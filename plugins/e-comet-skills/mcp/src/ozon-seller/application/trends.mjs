import { validateAuthorizedJobLimits } from './job-limits.mjs';
import { isTrendErrorDetails } from '../domain/converters/errors.converter.mjs';
import { ozonPackageDeadline } from '../domain/converters/package-result.converter.mjs';
import { trendTable } from '../domain/converters/trends.converter.mjs';
import { allTrendItems, isTrendBlock } from '../domain/policies/trends.policy.mjs';
import { ToolExecutionError } from '../../shared/coded-error.mjs';
import { countRunProgress } from '../../shared/run-progress.mjs';
import { isRecord } from '../../shared/values.mjs';
import { OZON_TRENDS_TERMINAL_CODE_STAGES } from '../../transport/extension/wire.mjs';
const JOB_TYPE = 'ozon_seller_category_trends';
// The extension supplies an error code. Its free-form text can contain private Seller data.
const messages = {
    OZON_AUTHORIZATION_REJECTED: 'The signed Ozon trends authorization was rejected.',
    OZON_ADMISSION_CAPACITY_EXHAUSTED: 'Ozon operations are at capacity. Wait for active operations to finish.',
    OZON_ROUTE_NOT_READY: 'No ready Ozon Seller page was reachable. Check the browser connection and the signed-in Ozon Seller page.',
    OZON_TRENDS_CAPABILITY_UNAVAILABLE: 'Update the e-Comet extension to use Ozon category trends.',
    OZON_CONTEXT_CHANGED: 'The Ozon company or category changed. Check the original selection before continuing.',
    PREFLIGHT_FAILED: 'Ozon Seller trends access or the category tree could not be checked.',
    OZON_TRENDS_ACCESS_DENIED: 'Ozon Seller did not grant access to Trends. On Premium, the manager can assign the Analyst role.',
    OZON_TRENDS_CATEGORY_UNAVAILABLE: 'Ozon Seller could not match the category uniquely. Ask the user for the exact category path.',
    OZON_TRENDS_READ_FAILED: 'The Ozon Seller trends request failed.',
    OZON_TRENDS_RESPONSE_INVALID: 'The Ozon trends response could not be verified. Offer to report the problem to e-Comet.',
    OZON_RATE_LIMITED: 'Ozon limited requests. Respect Retry-After when provided. Do not retry automatically.',
    OPERATION_CANCELLED: 'The Ozon trends operation was cancelled.',
    OPERATION_DEADLINE_EXCEEDED: 'The Ozon trends operation reached its deadline.',
};
const failure = (code, stage, message, details) => ({
    code,
    stage,
    retryable: false,
    message,
    ...(details ? { details } : {}),
});
const knownCode = (code) => typeof code === 'string' && Object.hasOwn(OZON_TRENDS_TERMINAL_CODE_STAGES, code);
// The extension's OZON_ROUTE_GUIDANCE carries these five observed causes as text on the existing wire.
const tabStep = 'Keep any authenticated Ozon Seller tab open at https://seller.ozon.ru/app';
const routeGuidance = [
    `No Ozon Seller tab is open. ${tabStep}`,
    `The Ozon Seller tab is not on a ready app page or did not answer. ${tabStep}`,
    'The Ozon Seller tab has no company selected. Choose a company in the Ozon Seller tab at https://seller.ozon.ru/app',
    'The Ozon Seller tab has an unreadable company selection. Sign out of Ozon Seller, sign in again and choose a company',
    'The Ozon Seller tab has more than one company selected at once. Sign out of Ozon Seller, sign in again and choose one company',
];
// Parse boundary: the broker reports invalid frames as ARTIFACT_REJECTED even for a result-only package.
const stopError = (error) => {
    const { code, stage, retryable, details, message } = isRecord(error) ? error : {};
    if (code === 'ARTIFACT_REJECTED')
        return failure('OZON_TRENDS_RESPONSE_INVALID', 'execution', messages.OZON_TRENDS_RESPONSE_INVALID);
    if (knownCode(code) && stage === OZON_TRENDS_TERMINAL_CODE_STAGES[code] && retryable === false) {
        const guidance = code === 'OZON_ROUTE_NOT_READY' ? routeGuidance.find((step) => step === message) : undefined;
        return failure(code, OZON_TRENDS_TERMINAL_CODE_STAGES[code], guidance ?? messages[code], isTrendErrorDetails(code, details) ? details : undefined);
    }
    return failure('OZON_EXECUTION_INTERRUPTED', 'execution', 'The Ozon trends operation stopped before all results arrived.');
};
export const executeOzonTrendsJob = async ({ authorization, jobId, requestOzonReportPackage, now, foreignJobs, }) => {
    const signed = validateAuthorizedJobLimits(authorization, foreignJobs);
    if (signed?.jobType !== JOB_TYPE) {
        throw new ToolExecutionError('BROWSER_JOB_TYPE_MISMATCH', 'The signed job does not authorize Ozon category trends.', 'authorization', false);
    }
    const { job } = signed;
    if (job.jobId !== jobId) {
        throw new ToolExecutionError('OZON_AUTHORIZATION_REJECTED', 'The signed job does not match the requested job_id.', 'authorization', false);
    }
    const items = allTrendItems(job);
    const blocks = [];
    let stop;
    try {
        await requestOzonReportPackage({
            family: 'trends',
            items,
            deadlineAt: ozonPackageDeadline(authorization, now()),
        }, {
            onItemResult: countRunProgress(items.length, async (index, result) => {
                if (stop)
                    return;
                if (isRecord(result) && result.ok === false) {
                    stop = stopError(result.error);
                    return;
                }
                const first = blocks[0];
                const block = isRecord(result) && result.ok === true ? result.block : undefined;
                if (!items[index] ||
                    index !== blocks.length ||
                    !isTrendBlock(block, items[index]) ||
                    (first && (first.binding !== block.binding || first.path !== block.path))) {
                    stop = failure('OZON_TRENDS_RESPONSE_INVALID', 'execution', messages.OZON_TRENDS_RESPONSE_INVALID);
                    throw new Error(stop.message);
                }
                blocks.push(block);
            }),
        });
    }
    catch (error) {
        stop ??= stopError(error);
    }
    const table = trendTable(blocks);
    const first = blocks[0];
    const next = items[blocks.length];
    const scope = {
        jobType: JOB_TYPE,
        marketplace: 'ozon',
        category: first?.path ?? job.category,
        dateFrom: job.dateFrom,
        dateTo: job.dateTo,
        ...table,
    };
    if (!first) {
        return {
            ...scope,
            ok: false,
            status: 'failed',
            unread: { dateFrom: job.dateFrom, dateTo: job.dateTo },
            error: stop ?? stopError(undefined),
        };
    }
    const result = { ...scope, ok: true, source: first.binding.slice(0, 8) };
    if (!next)
        return { ...result, status: 'complete' };
    return {
        ...result,
        status: 'partial',
        unread: { dateFrom: job.dateFrom, dateTo: next.dateTo },
        error: stop ?? stopError(undefined),
    };
};
