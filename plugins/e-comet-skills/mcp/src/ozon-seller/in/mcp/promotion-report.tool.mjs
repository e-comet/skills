import { invalidArgumentsMessage, validateArguments } from '../../../mcp-protocol/registry/validate.mjs';
import { deliverReportResult } from '../../../mcp-protocol/results/links.mjs';
import { textResult } from '../../../mcp-protocol/results/serialize.mjs';
import { validateAuthorizedJobLimits } from '../../application/job-limits.mjs';
import { executeOzonPromotionJob, getOzonPromotionArtifactResource } from '../../application/promotion.mjs';
import { contract } from '../../contract/promotion-report.contract.mjs';
import { OZON_PROMOTION_OPERATION_MAX_MS } from '../../domain/constants/limits.const.mjs';
import { isOzonPackageCapabilityFailure, safeOzonPromotionToolError } from '../../domain/converters/errors.converter.mjs';
import { releaseAuthorizationInBackground } from './authorize.mjs';
import { ToolExecutionError } from '../../../shared/coded-error.mjs';
import { StorageUnavailableError } from '../../../shared/storage-unavailable.mjs';
import { isRecord } from '../../../shared/values.mjs';
import { isJobId } from '../../../transport/extension/browser-job-reference.mjs';
import { jobFailureFromError } from '../../../transport/mcp/job-failure.mjs';
/**
 * ozon_seller_promotion_report: accepts only job_id, takes the process Ozon slot before requesting authorization,
 * derives dateFrom/dateTo strictly from the verified signed grant, and returns the common early jobFailure before execution.
 */
export const createPromotionReportTool = ({ answer, authorize, ozonPromotion, artifacts, withDownloadedUpdate, renderOzonResult, reportOutputDirectory, now, foreignJobs, }) => ({
    needsBridge: true,
    run: async (id, args = {}) => {
        const toolName = 'ozon_seller_promotion_report';
        const jobId = isRecord(args) ? args.job_id : undefined;
        const validation = validateArguments(contract.inputSchema, args);
        if (!validation.ok || !isJobId(jobId)) {
            await answer(id, textResult(jobFailureFromError(new ToolExecutionError('INVALID_TOOL_ARGUMENTS', invalidArgumentsMessage(toolName, validation), 'arguments', false), { stage: 'arguments', exchangeState: 'not_started' }), true));
            return;
        }
        const jobBudget = { bytes: 0 };
        let authorizationLease;
        let hold;
        let authorized = false;
        let storageStage = false;
        let terminalResult;
        let reportArtifacts = [];
        let signedDates;
        const failureResult = (error) => {
            let normalized;
            try {
                if (error instanceof ToolExecutionError)
                    normalized = safeOzonPromotionToolError(error);
                else if (error instanceof StorageUnavailableError)
                    normalized = error;
            }
            catch {
                normalized = undefined;
            }
            const safeError = normalized
                ? {
                    code: normalized.code,
                    message: normalized.message,
                    stage: normalized.stage,
                    retryable: false,
                    ...(normalized instanceof ToolExecutionError && normalized.details !== undefined
                        ? { details: normalized.details }
                        : {}),
                }
                : {
                    code: 'ARTIFACT_REJECTED',
                    message: 'The Ozon promotion report could not be completed safely.',
                    stage: 'artifact',
                    retryable: false,
                };
            return {
                ok: false,
                status: 'failed',
                jobType: 'ozon_seller_promotion_report',
                ...(signedDates ?? {}),
                error: safeError,
            };
        };
        try {
            const acquired = await authorize.authorizeOzonPromotion(jobId, () => {
                storageStage = true;
                artifacts.requireTarget();
                storageStage = false;
            });
            authorizationLease = acquired.lease;
            hold = acquired.hold;
            authorized = true;
            const canonical = validateAuthorizedJobLimits(authorizationLease.authorization, foreignJobs);
            if (canonical?.jobType === 'ozon_seller_promotion_report') {
                signedDates = { dateFrom: canonical.period.dateFrom, dateTo: canonical.period.dateTo };
            }
            const lease = authorizationLease;
            const result = await executeOzonPromotionJob({
                authorization: authorizationLease.authorization,
                requestOzonPromotionReport: (operation, handlers, timeout = OZON_PROMOTION_OPERATION_MAX_MS) => ozonPromotion.run(operation, handlers, timeout, lease),
                createArtifactWriter: artifacts.create,
                jobBudget,
                now,
                foreignJobs,
            });
            signedDates = { dateFrom: result.dateFrom, dateTo: result.dateTo };
            const resource = getOzonPromotionArtifactResource(result);
            reportArtifacts = resource ? [resource] : [];
            terminalResult = renderOzonResult(result, `Ozon Seller promotion report complete: one XLSX workbook for ${result.dateFrom} through ${result.dateTo}.`, reportArtifacts);
        }
        catch (caught) {
            const error = await withDownloadedUpdate(caught, isOzonPackageCapabilityFailure(caught));
            if (!authorized || !signedDates) {
                terminalResult = textResult(jobFailureFromError(error, {
                    stage: storageStage ? 'storage' : 'authorization',
                    ...(isOzonPackageCapabilityFailure(caught) ? { reason: 'extension_update_required' } : {}),
                    exchangeState: storageStage ? 'not_started' : 'unknown',
                }), true);
            }
            else {
                terminalResult = textResult(failureResult(error), true);
            }
        }
        finally {
            hold?.release();
            releaseAuthorizationInBackground(authorizationLease, 'after Ozon promotion report completion');
        }
        await answer(id, await deliverReportResult(terminalResult, reportArtifacts, reportOutputDirectory));
    },
});
