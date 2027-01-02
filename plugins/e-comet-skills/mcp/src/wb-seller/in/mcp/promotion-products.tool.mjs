import { invalidArgumentsMessage, validateArguments } from '../../../mcp-protocol/registry/validate.mjs';
import { deliverReportResult } from '../../../mcp-protocol/results/links.mjs';
import { resourceLinkResult, textResult, toolFailure } from '../../../mcp-protocol/results/serialize.mjs';
import { ToolExecutionError } from '../../../shared/coded-error.mjs';
import { REQUEST_TIMEOUT_MS } from '../../../shared/timeouts.mjs';
import { fieldOf, isOneOf, isRecord } from '../../../shared/values.mjs';
import { isJobId } from '../../../transport/extension/browser-job-reference.mjs';
import { browserJobRejectionDetails } from '../../../transport/failures/rejection.mjs';
import { failureDetails } from '../../../transport/failures/vocabulary.mjs';
import { jobFailureFromError } from '../../../transport/mcp/job-failure.mjs';
import { executeSellerPromotionProductsJob } from '../../application/export-promotion-products.mjs';
import { validatePromotionProductsJobLimits } from '../../application/promotion-job-limits.mjs';
import { contract } from '../../contract/promotion-products.contract.mjs';
import { sellerCompanyReleaseFailure, withSellerJobLease } from './signed-seller-job.mjs';
const JOB_TYPE = 'seller_promotion_products';
export const projectPromotionProductsReceipt = (result, defaults) => {
    const value = fieldOf(result, 'structuredContent');
    if (!isRecord(value) || value.jobType !== JOB_TYPE)
        return defaults;
    const deliveryFailed = isOneOf(['failed', 'partial'], fieldOf(value.fileDelivery, 'status'));
    const code = fieldOf(value.releaseError, 'code') ?? (deliveryFailed ? 'REPORT_DELIVERY_FAILED' : undefined);
    if (!code)
        return defaults;
    return {
        ...defaults,
        code: defaults.code ?? code,
        outcome: value.status === 'failed' ? 'failed' : 'partial',
        retryDisposition: 'forbidden',
    };
};
/** Keep every fresh workbook, including those from failed promotions and jobs with unconfirmed cabinet restoration. */
export const createPromotionProductsTool = ({ answer, authorization, sellerOperations, artifacts, withDownloadedUpdate, reportOutputDirectory, }) => ({
    needsBridge: true,
    // Parse boundary: the call's arguments, checked against the contract first.
    run: async (id, args = {}) => {
        const validation = validateArguments(contract.inputSchema, args);
        const jobId = fieldOf(args, 'job_id');
        if (!validation.ok || !isJobId(jobId)) {
            const error = new ToolExecutionError('INVALID_TOOL_ARGUMENTS', invalidArgumentsMessage(contract.name, validation), 'arguments');
            return answer(id, textResult(jobFailureFromError(error, { stage: 'arguments', exchangeState: 'not_started' }), true));
        }
        try {
            artifacts.requireTarget();
        }
        catch (error) {
            return answer(id, textResult(jobFailureFromError(error, { stage: 'storage', exchangeState: 'not_started' }), true));
        }
        const { result, failure, releaseError, authorized } = await withSellerJobLease(authorization, jobId, JOB_TYPE, validatePromotionProductsJobLimits, (job, expiresAt, lease) => executeSellerPromotionProductsJob({
            authorization: { jobType: JOB_TYPE, job, expiresAt },
            requestSellerOperation: (operation, handlers, timeout = REQUEST_TIMEOUT_MS) => sellerOperations.run(operation, handlers, timeout, lease),
            createArtifactWriter: artifacts.create,
        }), sellerCompanyReleaseFailure);
        if (result) {
            const delivered = releaseError ? { ...result, ok: false, releaseError } : result;
            const files = result.exports.flatMap((item) => item.files.flatMap((file) => (file.artifact ? [file.artifact] : [])));
            const summary = `Seller promotion products ${result.status}: ${files.length} XLSX artifact(s) for ${result.exports.length} promotion(s)${releaseError ? ', but seller cabinet restoration failed' : ''}.`;
            const linked = resourceLinkResult(delivered, summary, files, !delivered.ok);
            return answer(id, await deliverReportResult(linked, files, reportOutputDirectory));
        }
        const error = await withDownloadedUpdate(failure);
        if (!authorized) {
            const early = jobFailureFromError(error, { stage: 'authorization', exchangeState: 'unknown' });
            const releaseEvidence = releaseError && { code: releaseError.code, message: releaseError.message };
            return answer(id, textResult({ ...early, ...(releaseEvidence ? { releaseError: releaseEvidence } : {}) }, true));
        }
        const details = browserJobRejectionDetails(error) ?? failureDetails(error);
        const failed = toolFailure(error, {
            code: 'BROWSER_JOB_EXECUTION_FAILED',
            message: 'The authorized seller promotion job could not be completed.',
            stage: 'execution',
            retryable: false,
        });
        return answer(id, textResult({ ...failed, ...(details ? { details } : {}), ...(releaseError ? { releaseError } : {}) }, true));
    },
});
