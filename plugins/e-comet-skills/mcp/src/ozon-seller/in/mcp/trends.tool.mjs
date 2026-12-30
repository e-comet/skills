import { invalidArgumentsMessage, validateArguments } from '../../../mcp-protocol/registry/validate.mjs';
import { textResult } from '../../../mcp-protocol/results/serialize.mjs';
import { executeOzonTrendsJob } from '../../application/trends.mjs';
import { contract } from '../../contract/trends.contract.mjs';
import { isOzonPackageCapabilityFailure } from '../../domain/converters/errors.converter.mjs';
import { trendStopReason } from '../../domain/policies/trends.policy.mjs';
import { releaseAuthorizationInBackground } from './authorize.mjs';
import { ToolExecutionError } from '../../../shared/coded-error.mjs';
import { fieldOf, isRecord } from '../../../shared/values.mjs';
import { isJobId } from '../../../transport/extension/browser-job-reference.mjs';
import { jobFailureFromError } from '../../../transport/mcp/job-failure.mjs';
export const projectTrendsReceipt = (result, defaults) => {
    const reason = trendStopReason(fieldOf(result, 'structuredContent'));
    return reason && defaults.reason === undefined ? { ...defaults, reason } : defaults;
};
export const createTrendsTool = ({ answer, authorize, ozonPackage, withDownloadedUpdate, now, foreignJobs, }) => ({
    needsBridge: true,
    run: async (id, args = {}) => {
        const jobId = isRecord(args) ? args.job_id : undefined;
        const validation = validateArguments(contract.inputSchema, args);
        if (!validation.ok || !isJobId(jobId)) {
            const error = new ToolExecutionError('INVALID_TOOL_ARGUMENTS', invalidArgumentsMessage(contract.name, validation), 'arguments', false);
            await answer(id, textResult(jobFailureFromError(error, { stage: 'arguments', exchangeState: 'not_started' }), true));
            return;
        }
        let hold;
        let lease;
        let terminal;
        try {
            const acquired = await authorize.authorizeOzonPackage('trends', jobId);
            hold = acquired.hold;
            lease = acquired.lease;
            const result = await executeOzonTrendsJob({
                authorization: lease.authorization,
                jobId,
                requestOzonReportPackage: (request, handlers) => ozonPackage.run(request, handlers, acquired.lease),
                now,
                foreignJobs,
            });
            terminal = textResult(result, !result.ok);
        }
        catch (caught) {
            const missing = isOzonPackageCapabilityFailure(caught);
            const error = await withDownloadedUpdate(caught, missing);
            terminal = textResult(jobFailureFromError(error, {
                stage: 'authorization',
                ...(missing ? { reason: 'extension_update_required' } : {}),
                exchangeState: 'unknown',
            }), true);
        }
        finally {
            hold?.release();
            releaseAuthorizationInBackground(lease, 'after Ozon category trends completion');
        }
        await answer(id, terminal);
    },
});
