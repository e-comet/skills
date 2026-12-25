import { invalidArgumentsMessage, validateArguments } from '../../../mcp-protocol/registry/validate.mjs';
import { textResult } from '../../../mcp-protocol/results/serialize.mjs';
import { validateAuthorizedJobLimits } from '../../application/job-limits.mjs';
import { executeOzonSearchPositionsJob, rejectedOzonSearchPositions } from '../../application/search-positions.mjs';
import { contract } from '../../contract/search-positions.contract.mjs';
import { isOzonPackageCapabilityFailure } from '../../domain/converters/errors.converter.mjs';
import { releaseAuthorizationInBackground } from './authorize.mjs';
import { ToolExecutionError } from '../../../shared/coded-error.mjs';
import { isRecord } from '../../../shared/values.mjs';
import { isJobId } from '../../../transport/extension/browser-job-reference.mjs';
import { jobFailureFromError } from '../../../transport/mcp/job-failure.mjs';
/**
 * ozon_search_positions: accepts only job_id, takes the process Ozon slot before authorization,
 * derives queries/skus/region/platform strictly from the signed grant, and returns early jobFailure before execution.
 */
export const createSearchPositionsTool = ({ answer, authorize, ozonPackage, withDownloadedUpdate, now, foreignJobs, }) => ({
    needsBridge: true,
    run: async (id, args = {}) => {
        const toolName = 'ozon_search_positions';
        const jobId = isRecord(args) ? args.job_id : undefined;
        const validation = validateArguments(contract.inputSchema, args);
        if (!validation.ok || !isJobId(jobId)) {
            await answer(id, textResult(jobFailureFromError(new ToolExecutionError('INVALID_TOOL_ARGUMENTS', invalidArgumentsMessage(toolName, validation), 'arguments', false), { stage: 'arguments', exchangeState: 'not_started' }), true));
            return;
        }
        let authorizationLease;
        let hold;
        let authorized = false;
        let signedRequest;
        try {
            const acquired = await authorize.authorizeOzonPackage('positions', jobId);
            authorizationLease = acquired.lease;
            hold = acquired.hold;
            authorized = true;
            const canonical = validateAuthorizedJobLimits(authorizationLease.authorization, foreignJobs);
            if (canonical?.jobType === 'ozon_search_positions') {
                signedRequest = canonical.request;
            }
            const lease = authorizationLease;
            const result = await executeOzonSearchPositionsJob({
                authorization: authorizationLease.authorization,
                requestOzonReportPackage: (packageRequest, handlers) => ozonPackage.run(packageRequest, handlers, lease),
                now,
                foreignJobs,
            });
            await answer(id, textResult(result, !result.ok));
        }
        catch (caught) {
            const error = await withDownloadedUpdate(caught, isOzonPackageCapabilityFailure(caught));
            if (!authorized || !signedRequest) {
                await answer(id, textResult(jobFailureFromError(error, {
                    stage: 'authorization',
                    ...(isOzonPackageCapabilityFailure(caught) ? { reason: 'extension_update_required' } : {}),
                    exchangeState: 'unknown',
                }), true));
            }
            else {
                const result = rejectedOzonSearchPositions(signedRequest, error);
                await answer(id, textResult(result, !result.ok));
            }
        }
        finally {
            hold?.release();
            releaseAuthorizationInBackground(authorizationLease, 'after Ozon search positions completion');
        }
    },
});
