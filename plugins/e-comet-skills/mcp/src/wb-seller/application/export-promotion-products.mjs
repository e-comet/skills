import { ToolExecutionError } from '../../shared/coded-error.mjs';
import { currentRun } from '../../shared/run-progress.mjs';
import { fieldOf, isNonNegativeSafeInteger, isOneOf, isUnknownArray } from '../../shared/values.mjs';
import { PROMOTION_GENERATE_OUTCOME_UNKNOWN, SELLER_OPERATION_STAGES, SELLER_PROMOTION_FILE_KINDS, UNCLASSIFIED_FETCH_ERROR_CODE, } from '../../transport/extension/wire.mjs';
import { abortsSellerPackage, receiveSellerWorkbook, sellerError } from './export-reviews.mjs';
import { createPacedSellerRequest, delay } from './seller-pacing.mjs';
import { MAX_CONSECUTIVE_SELLER_EXPORT_FAILURES, MAX_SELLER_PROMOTION_DETAIL_ATTEMPTS, MAX_SELLER_PROMOTION_FETCH_ATTEMPTS, MAX_SELLER_PROMOTION_PROBE_ATTEMPTS, MIN_SELLER_OPERATION_AGENT_INTERVAL_MS, PROMOTION_FETCH_WAITS_MS, SELLER_DOWNLOAD_TIMEOUT_MS, SELLER_JOB_DOWNLOAD_RESERVE_MS, SELLER_JOB_MAX_DURATION_MS, } from '../domain/constants/limits.const.mjs';
import { PROMOTION_SKIP_REASONS, PROMOTION_STOP_REASONS, PROMOTION_UNREACHED_REASONS, } from '../domain/constants/promotion.const.mjs';
// The codes this job raises or explains itself, with the agent's step for each.
export const PROMOTION_FAILURE_MESSAGES = {
    PROMOTION_FILE_NOT_READY: 'Wildberries did not provide a fresh product file for this promotion in time. Generating the file changes nothing in ' +
        'the seller portal, so a new job for this promotion is safe if the user asks for it; do not repeat it automatically.',
    PROMOTION_FILE_REFUSED: 'Wildberries refused to generate the product file for this promotion; nothing was changed in the seller portal. ' +
        'Tell the user; do not repeat it automatically.',
    SELLER_ENTITY_CHANGED: 'The company was switched in the Wildberries seller portal during the job, so the job stopped; finished workbooks are ' +
        'kept. Ask the user not to switch companies until the job ends, then request a new browser job for the promotions ' +
        'that did not complete.',
};
const hasCode = (error, code) => fieldOf(error, 'code') === code;
// Wildberries itself refused: its envelope said `error:true`.
const wbRefused = (error) => hasCode(error, 'SELLER_RESPONSE_INVALID') && fieldOf(fieldOf(error, 'details'), 'wbRefused') === true;
// A detail is refused by that envelope or by any 4xx the page relays as a status (live: 400 `error:true`); 401, 403 and 429
// arrive under their own codes.
const detailRefused = (error) => {
    const status = fieldOf(fieldOf(error, 'details'), 'httpStatus');
    return wbRefused(error) || (hasCode(error, 'SELLER_RESPONSE_INVALID') && typeof status === 'number' && status >= 400 && status < 500);
};
// A send the scope refuses as out of order or over its cap; a retry refused so says nothing about the earlier failure.
const scopeRefused = (error) => hasCode(error, 'SELLER_OPERATION_NOT_ALLOWED');
// A refused file says nothing about the cabinet, and a workbook over the limit stays over it.
const NOT_SYSTEMIC_CODES = new Set(['PROMOTION_FILE_REFUSED', 'ARTIFACT_TOO_LARGE']);
const promotionError = (code, retryable, cause) => {
    const error = new ToolExecutionError(code, PROMOTION_FAILURE_MESSAGES[code], 'execution', retryable);
    if (cause instanceof ToolExecutionError)
        error.details = cause.details;
    return error;
};
const unrecognizedAnswer = () => new ToolExecutionError('SELLER_RESPONSE_INVALID', 'Wildberries answered the promotion request in a shape e-Comet does not recognize. This is an e-Comet defect: offer to ' +
    'report it; do not repeat the job automatically.', 'execution', false);
const DEADLINE_CODE = 'SELLER_JOB_DEADLINE_EXCEEDED';
const deadlineExceeded = () => new ToolExecutionError(DEADLINE_CODE, 'The seller job ran out of authorized time before this promotion file was finished.', 'execution', true);
// The closed error of a failure as the agent reads it; a company switch gets this job's own step.
const failure = (error) => {
    const normalized = sellerError(error, UNCLASSIFIED_FETCH_ERROR_CODE, 'The seller promotion request failed.');
    return normalized.code === 'SELLER_ENTITY_CHANGED'
        ? { ...normalized, message: PROMOTION_FAILURE_MESSAGES.SELLER_ENTITY_CHANGED }
        : normalized;
};
// The stop a failure calls for: the cabinet's rate limit, the deadline, a company switch, or whatever stops a review export.
const stopFor = (error) => {
    if (hasCode(error, 'SELLER_CABINET_RATE_LIMITED'))
        return { reason: 'rate_limited', stopReason: 'rate_limited' };
    if (hasCode(error, DEADLINE_CODE))
        return { reason: 'deadline', stopReason: 'deadline' };
    if (hasCode(error, 'SELLER_ENTITY_CHANGED'))
        return { reason: 'stopped', stopReason: 'entity_changed' };
    if (hasCode(error, 'ARTIFACT_TOO_LARGE'))
        return undefined;
    return hasCode(error, 'SELLER_CONTEXT_CHANGED') || abortsSellerPackage(error) ? { reason: 'stopped' } : undefined;
};
const nullableCount = (value) => value === null || isNonNegativeSafeInteger(value);
// Parse boundary: a detail answer as the extension relayed it. Only the signed promotion's four counts, its files and its
// skip are read; WB's promotion name never reaches it.
const parseDetail = (response, promotionId) => {
    const data = fieldOf(response, 'data');
    const counts = fieldOf(data, 'counts');
    const inPromoActionTotal = fieldOf(counts, 'inPromoActionTotal');
    const notInPromoActionTotal = fieldOf(counts, 'notInPromoActionTotal');
    const participating = fieldOf(counts, 'participating');
    const excluded = fieldOf(counts, 'excluded');
    const files = fieldOf(data, 'files');
    const skip = fieldOf(data, 'skip');
    if (fieldOf(data, 'stage') !== SELLER_OPERATION_STAGES.detail ||
        fieldOf(data, 'promotionId') !== promotionId ||
        !isNonNegativeSafeInteger(inPromoActionTotal) ||
        !isNonNegativeSafeInteger(notInPromoActionTotal) ||
        !nullableCount(participating) ||
        !nullableCount(excluded) ||
        !isUnknownArray(files)) {
        return undefined;
    }
    const parsedCounts = { inPromoActionTotal, notInPromoActionTotal, participating, excluded };
    if (skip !== undefined) {
        return isOneOf(PROMOTION_SKIP_REASONS, skip) && files.length === 0 ? { counts: parsedCounts, skip, files: [] } : undefined;
    }
    const kinds = files.filter((kind) => isOneOf(SELLER_PROMOTION_FILE_KINDS, kind));
    return kinds.length === files.length && kinds.length >= 1 && kinds.length <= 2 && new Set(kinds).size === kinds.length
        ? { counts: parsedCounts, files: kinds }
        : undefined;
};
/**
 * Executes a signed seller promotion products job: for each signed promotion in order, its detail decides the files; each
 * file is probed, generated once and fetched until fresh, and every fresh workbook is written by the seller artifact writer.
 */
export const executeSellerPromotionProductsJob = async ({ authorization: { job, expiresAt }, requestSellerOperation, createArtifactWriter, jobBudget = { bytes: 0 }, now = Date.now, delay: delayFn = delay, fetchWaitsMs = PROMOTION_FETCH_WAITS_MS, onProgress, }) => {
    // By default the run meter the buyer and Ozon jobs report through counts the promotions.
    const meter = currentRun.getStore();
    const reportProgress = onProgress ??
        ((completed, total) => {
            if (meter)
                meter.progress = { completed, total };
        });
    const startedAt = now();
    // As in reviews, the job stops before the signed token or the seller scope runs out, or the scope expiry would cancel the
    // operation in flight as an authorization failure. Every send checks it, so the reserve covers one fetch in flight.
    const jobDeadline = Math.min(startedAt + SELLER_JOB_MAX_DURATION_MS, expiresAt === undefined ? Infinity : expiresAt * 1000 - SELLER_JOB_DOWNLOAD_RESERVE_MS);
    // Reserve 66 of the writer's 180 characters for the longest promotion ID, kind, UTC stamp and punctuation.
    // Calendar jobs carry the WB supplier ID. Never use a legacy seller name or a partial ID in its place.
    const supplier = job.org && 'id' in job.org && /^[A-Za-z0-9_-]{1,114}$/.test(job.org.id) ? `-${job.org.id}` : '';
    const stamp = new Date(startedAt).toISOString().replace(/[-:]|\.\d+/g, '');
    const paced = createPacedSellerRequest(requestSellerOperation, MIN_SELLER_OPERATION_AGENT_INTERVAL_MS, now, delayFn);
    const send = (operation, handlers, timeout) => now() >= jobDeadline ? Promise.reject(deadlineExceeded()) : paced(operation, handlers, timeout);
    let stop;
    // A read is sent again after any failure within its cap, unless the failure stops the job or `final` says another
    // answer would be the same. A retry the scope refuses ends the read with the earlier, real failure.
    const read = async (operation, attempts, final = () => false) => {
        let lastError;
        for (let attempt = 0; attempt < attempts; attempt += 1) {
            try {
                return { response: await send(operation) };
            }
            catch (error) {
                if (attempt > 0 && scopeRefused(error))
                    break;
                lastError = error;
                if (stopFor(error) || final(error) || scopeRefused(error))
                    break;
            }
        }
        return { error: lastError };
    };
    const exportFile = async (promotionIndex, promotionId, kind) => {
        const operation = (stage) => ({ promotionIndex, stage, fileKind: kind });
        const failed = (error) => {
            stop ??= stopFor(error);
            return { kind, status: 'failed', error: failure(error) };
        };
        const probe = await read(operation(SELLER_OPERATION_STAGES.probeFile), MAX_SELLER_PROMOTION_PROBE_ATTEMPTS);
        if ('error' in probe)
            return failed(probe.error);
        try {
            await send(operation(SELLER_OPERATION_STAGES.generateFile));
        }
        catch (error) {
            // An unknown outcome may still have made the file, and only the fetches can tell; generation is never sent twice.
            if (!hasCode(error, PROMOTION_GENERATE_OUTCOME_UNKNOWN)) {
                return failed(wbRefused(error) ? promotionError('PROMOTION_FILE_REFUSED', false, error) : error);
            }
        }
        let fetchError;
        for (let attempt = 0; attempt < MAX_SELLER_PROMOTION_FETCH_ATTEMPTS; attempt += 1) {
            if (attempt > 0)
                await delayFn(fetchWaitsMs[attempt - 1] ?? 0);
            const received = await receiveSellerWorkbook({
                send: (handlers) => send(operation(SELLER_OPERATION_STAGES.fetchFile), handlers, SELLER_DOWNLOAD_TIMEOUT_MS),
                createArtifactWriter,
                fileName: `wb-promotion-${promotionId}-${kind}${supplier}-${stamp}.xlsx`,
                jobBudget,
            });
            if ('artifact' in received)
                return { kind, status: 'complete', artifact: received.artifact };
            if ('response' in received) {
                // The cabinet still holds no file newer than the probe's; any other answer would only repeat itself.
                if (fieldOf(fieldOf(received.response, 'data'), 'notReady') !== true) {
                    fetchError = unrecognizedAnswer();
                    break;
                }
                fetchError = promotionError('PROMOTION_FILE_NOT_READY', true);
                continue;
            }
            // A fetch the scope refuses after an earlier one keeps that earlier failure as the cause.
            if (attempt === 0 || !scopeRefused(received.error))
                fetchError = received.error;
            if (received.stop) {
                stop ??= stopFor(received.error) ?? { reason: 'stopped' };
                break;
            }
            if (stopFor(received.error) || hasCode(received.error, 'ARTIFACT_TOO_LARGE') || scopeRefused(received.error))
                break;
        }
        return failed(fetchError);
    };
    const exportPromotion = async (promotionIndex, promotionId) => {
        const detailRead = await read({ promotionIndex, stage: SELLER_OPERATION_STAGES.detail }, MAX_SELLER_PROMOTION_DETAIL_ATTEMPTS, detailRefused);
        if ('error' in detailRead) {
            if (detailRefused(detailRead.error))
                return { promotionId, status: 'skipped', reason: 'not_available', files: [] };
            // Accepted residual "A detail 401/403 stops the promotion job": docs/architecture/residuals/wildberries.md.
            stop ??= stopFor(detailRead.error);
            return { promotionId, status: 'failed', error: failure(detailRead.error), files: [] };
        }
        const detail = parseDetail(detailRead.response, promotionId);
        if (!detail)
            return { promotionId, status: 'failed', error: failure(unrecognizedAnswer()), files: [] };
        if (detail.skip)
            return { promotionId, status: 'skipped', reason: detail.skip, counts: detail.counts, files: [] };
        const files = [];
        for (const kind of detail.files) {
            if (stop)
                break;
            files.push(await exportFile(promotionIndex, promotionId, kind));
        }
        const error = files.find((file) => file.status === 'failed')?.error;
        return { promotionId, status: error ? 'failed' : 'complete', counts: detail.counts, ...(error ? { error } : {}), files };
    };
    const items = [];
    let consecutiveFailures = 0;
    for (const [promotionIndex, promotionId] of job.promotionIds.entries()) {
        if (!stop && now() >= jobDeadline)
            stop = { reason: 'deadline', stopReason: 'deadline' };
        const item = stop
            ? { promotionId, status: 'skipped', reason: stop.reason, files: [] }
            : await exportPromotion(promotionIndex, promotionId);
        items.push(item);
        reportProgress(items.length, job.promotionIds.length);
        // A promotion's own state or its refusal says nothing about the cabinet, so it leaves the breaker as it was.
        if (item.status === 'complete')
            consecutiveFailures = 0;
        const systemic = [item.error, ...item.files.map((file) => file.error)].some((error) => error !== undefined && !NOT_SYSTEMIC_CODES.has(error.code));
        if (item.status === 'failed' && systemic && (consecutiveFailures += 1) >= MAX_CONSECUTIVE_SELLER_EXPORT_FAILURES) {
            stop ??= { reason: 'stopped', stopReason: 'consecutive_failures' };
        }
    }
    const answered = items.filter((item) => item.status === 'complete' || (item.status === 'skipped' && isOneOf(PROMOTION_SKIP_REASONS, item.reason))).length;
    const status = answered === items.length ? 'complete' : answered === 0 ? 'failed' : 'partial';
    return {
        ok: status !== 'failed',
        status,
        jobType: 'seller_promotion_products',
        jobId: job.jobId,
        ...(job.org ? { org: job.org } : {}),
        ...(stop?.stopReason ? { stopReason: stop.stopReason } : {}),
        exports: items,
    };
};
