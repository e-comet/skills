import { invalidArgumentsMessage, validateArguments } from '../../../mcp-protocol/registry/validate.mjs';
import { deliverReportResult } from '../../../mcp-protocol/results/links.mjs';
import { textResult } from '../../../mcp-protocol/results/serialize.mjs';
import { contract as bestsellersContract } from '../../contract/bestsellers-report.contract.mjs';
import { executeBestsellersJob, executeOzonAnalyticsJob, safeOzonAnalyticsToolError } from '../../application/analytics.mjs';
import { validateAuthorizedJobLimits } from '../../application/job-limits.mjs';
import { getOzonReportPackageArtifactResources } from '../../application/package.mjs';
import { executeOzonPromotionPackageJob } from '../../application/promotion.mjs';
import { contract as analyticsContract } from '../../contract/analytics-report.contract.mjs';
import { contract as promotionContract } from '../../contract/promotion-reports.contract.mjs';
import { isOzonPackageCapabilityFailure, safeOzonPromotionToolError } from '../../domain/converters/errors.converter.mjs';
import { rejectedOzonPackage } from '../../domain/converters/package-result.converter.mjs';
import { releaseAuthorizationInBackground } from './authorize.mjs';
import { ToolExecutionError } from '../../../shared/coded-error.mjs';
import { StorageUnavailableError } from '../../../shared/storage-unavailable.mjs';
import { isRecord } from '../../../shared/values.mjs';
import { isJobId } from '../../../transport/extension/browser-job-reference.mjs';
import { jobFailureFromError } from '../../../transport/mcp/job-failure.mjs';
const PACKAGE_TOOLS = {
    promotion: { toolName: 'ozon_seller_promotion_reports', contract: promotionContract },
    bestsellers: { toolName: 'ozon_seller_bestsellers_report', contract: bestsellersContract },
    analytics: { toolName: 'ozon_seller_analytics_report', contract: analyticsContract },
};
export const createPackageTool = ({ family, answer, authorize, ozonPackage, artifacts, withDownloadedUpdate, renderOzonResult, reportOutputDirectory, now, foreignJobs, rememberArtifact, }) => {
    const { toolName, contract } = PACKAGE_TOOLS[family];
    return {
        needsBridge: true,
        run: async (id, args = {}, sessionScope) => {
            const itemProperty = family === 'promotion' ? 'periods' : 'reports';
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
            let signedItems = [];
            let terminalResult;
            let reportArtifacts = [];
            const safeFailure = (error) => {
                if (error instanceof StorageUnavailableError) {
                    return { code: error.code, message: error.message, stage: error.stage, retryable: false };
                }
                try {
                    const safe = family !== 'promotion' ? safeOzonAnalyticsToolError(error) : safeOzonPromotionToolError(error);
                    return {
                        code: safe.code,
                        message: safe.message,
                        stage: safe.stage,
                        retryable: false,
                        ...(safe.details === undefined ? {} : { details: safe.details }),
                    };
                }
                catch {
                    return {
                        code: 'ARTIFACT_REJECTED',
                        message: `The Ozon ${family} report package could not be completed safely.`,
                        stage: 'artifact',
                        retryable: false,
                    };
                }
            };
            const failedPackage = (error) => {
                const result = rejectedOzonPackage(toolName, itemProperty, signedItems, safeFailure(error));
                if (isOzonPackageCapabilityFailure(error))
                    result.stopReason = 'capability_unavailable';
                return result;
            };
            try {
                const acquired = await authorize.authorizeOzonPackage(family, jobId, () => {
                    storageStage = true;
                    artifacts.requireTarget();
                    storageStage = false;
                });
                authorizationLease = acquired.lease;
                hold = acquired.hold;
                authorized = true;
                const canonical = validateAuthorizedJobLimits(authorizationLease.authorization, foreignJobs);
                if (canonical?.jobType === 'ozon_seller_promotion_reports' && family === 'promotion') {
                    signedItems = canonical.periods.map((item) => ({ ...item }));
                }
                else if (canonical?.jobType === 'ozon_seller_analytics_report' && family === 'analytics') {
                    signedItems = canonical.reports.map((item) => ({ ...item }));
                }
                else if (canonical?.jobType === 'ozon_seller_bestsellers_report' && family === 'bestsellers') {
                    signedItems = [{ categories: canonical.categories }];
                }
                const lease = authorizationLease;
                const sharedExecution = {
                    authorization: authorizationLease.authorization,
                    requestOzonReportPackage: (packageRequest, handlers) => ozonPackage.run(packageRequest, handlers, lease),
                    createArtifactWriter: artifacts.create,
                    jobBudget,
                    now,
                    foreignJobs,
                };
                const result = family === 'promotion'
                    ? await executeOzonPromotionPackageJob(sharedExecution)
                    : family === 'bestsellers'
                        ? await executeBestsellersJob(sharedExecution)
                        : await executeOzonAnalyticsJob(sharedExecution);
                const resources = getOzonReportPackageArtifactResources(result);
                reportArtifacts = resources;
                const workbook = resources[0];
                const artifactId = family === 'bestsellers' && result.status === 'complete' && workbook && sessionScope !== undefined
                    ? rememberArtifact(sessionScope, workbook, authorizationLease.verifiedAccountId)
                    : undefined;
                const summary = `Ozon Seller ${family} report package ${result.status}: ${resources.length} of ${Math.max(1, signedItems.length)} XLSX workbook(s) available.`;
                terminalResult = renderOzonResult(artifactId === undefined ? result : { ...result, artifact_id: artifactId }, artifactId === undefined
                    ? summary
                    : summary + '\nSame-session upload reference: ' + JSON.stringify({ artifact_id: artifactId }), resources, !result.ok);
            }
            catch (caught) {
                const error = await withDownloadedUpdate(caught, isOzonPackageCapabilityFailure(caught));
                if (!authorized || signedItems.length === 0) {
                    terminalResult = textResult(jobFailureFromError(error, {
                        stage: storageStage ? 'storage' : 'authorization',
                        ...(isOzonPackageCapabilityFailure(caught) ? { reason: 'extension_update_required' } : {}),
                        exchangeState: storageStage ? 'not_started' : 'unknown',
                    }), true);
                }
                else {
                    terminalResult = textResult(failedPackage(error), true);
                }
            }
            finally {
                hold?.release();
                releaseAuthorizationInBackground(authorizationLease, `after Ozon ${family} report package completion`);
            }
            await answer(id, await deliverReportResult(terminalResult, reportArtifacts, reportOutputDirectory));
        },
    };
};
