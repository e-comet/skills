import { ToolExecutionError } from '../../shared/coded-error.mjs';
import { hasOnlyOwnKeys, hasOwnKeys, isHttpStatus, isNonNegativeSafeInteger, isOneOf, isRecord } from '../../shared/values.mjs';
const BROWSER_JOB_REJECTION_CODES = new Set(['BROWSER_JOB_REJECTED', 'BROWSER_JOB_ACCOUNT_MISMATCH']);
export const BROWSER_JOB_REJECTION_REASONS = new Set([
    'public_key_not_configured',
    'user_not_available',
    'invalid_format',
    'invalid_algorithm',
    'invalid_signature',
    'issuer_mismatch',
    'audience_mismatch',
    'subject_mismatch',
    'expired',
    'invalid_job',
    'token_reuse',
    'ecomet_not_authenticated',
    'activation_storage_unavailable',
    'activation_profile_unavailable',
    'device_clock_ahead',
    'device_clock_behind',
    'storage_unavailable',
    'ozon_busy',
    'authentication_required',
    'user_mismatch',
    'job_not_found',
    'rate_limited',
    'service_unavailable',
    'network',
    'deadline',
    'invalid_response',
    'job_id_mismatch',
    'job_type_mismatch',
    'session_changed',
    'cancelled',
    'account_unavailable',
    'capacity',
    'unknown',
]);
export const BROWSER_JOB_INVALID_JOB_DIAGNOSTICS = new Set([
    'job_type',
    'jobs_count',
    'descriptor_type',
    'descriptor_shape',
    'date_from',
    'date_to_or_range',
    'claims_iat_or_jti',
]);
export const BROWSER_JOB_STORAGE_DIAGNOSTICS = new Set(['cache_full', 'cache_invalid', 'storage_unavailable']);
export const BROWSER_JOB_EXCHANGE_STATES = ['not_started', 'not_received', 'received', 'unknown'];
export const DEVICE_CLOCK_REASONS = ['device_clock_ahead', 'device_clock_behind'];
export const MAX_RETRY_AFTER_SECONDS = 86_400;
export const MAX_PROBLEM_TEXT_LENGTH = 512;
const isBoundedProblemText = (value) => typeof value === 'string' && value.length > 0 && value.length <= MAX_PROBLEM_TEXT_LENGTH;
// Parse boundary: `value` comes from the extension and is narrowed here.
export const parseBrowserJobRejection = (code, value) => {
    if (!BROWSER_JOB_REJECTION_CODES.has(code) ||
        !isRecord(value) ||
        !hasOnlyOwnKeys(value, [
            'schemaVersion',
            'reason',
            'exchangeState',
            'httpStatus',
            'retryAfterSeconds',
            'diagnostic',
            'skewMinutes',
        ]) ||
        !hasOwnKeys(value, ['schemaVersion', 'reason']) ||
        value.schemaVersion !== 1 ||
        typeof value.reason !== 'string' ||
        !BROWSER_JOB_REJECTION_REASONS.has(value.reason))
        return undefined;
    const { reason, exchangeState, httpStatus, retryAfterSeconds, diagnostic, skewMinutes } = value;
    if (exchangeState !== undefined && !isOneOf(BROWSER_JOB_EXCHANGE_STATES, exchangeState))
        return undefined;
    if (httpStatus !== undefined && !isHttpStatus(httpStatus))
        return undefined;
    if (retryAfterSeconds !== undefined && (!isNonNegativeSafeInteger(retryAfterSeconds) || retryAfterSeconds > MAX_RETRY_AFTER_SECONDS))
        return undefined;
    if (diagnostic !== undefined) {
        const validInvalidJob = reason === 'invalid_job' && BROWSER_JOB_INVALID_JOB_DIAGNOSTICS.has(diagnostic);
        const validStorage = reason === 'storage_unavailable' && BROWSER_JOB_STORAGE_DIAGNOSTICS.has(diagnostic);
        if (typeof diagnostic !== 'string' || (!validInvalidJob && !validStorage))
            return undefined;
    }
    if (skewMinutes !== undefined &&
        (!isOneOf(DEVICE_CLOCK_REASONS, reason) || !isNonNegativeSafeInteger(skewMinutes) || skewMinutes > 1_000_000))
        return undefined;
    return {
        schemaVersion: 1,
        reason,
        ...(exchangeState === undefined ? {} : { exchangeState }),
        ...(httpStatus === undefined ? {} : { httpStatus }),
        ...(retryAfterSeconds === undefined ? {} : { retryAfterSeconds }),
        ...(diagnostic === undefined ? {} : { diagnostic }),
        ...(skewMinutes === undefined ? {} : { skewMinutes }),
    };
};
// The agent's next step and its owner for a refusal reason the extension names (spec 7.2).
// Never unconditionally suggests requesting a new browser job.
export const rejectionGuidance = (rejection) => {
    if (rejection?.reason === 'activation_profile_unavailable')
        return ('The extension could not verify the e-Comet profile. Run e_comet_diagnose once (runtime, safe_probes, extension_snapshot): it can restore the profile. ' +
            'If activation is still not present, ask the user to open the extension and follow what it shows: «Войти заново» or «Войти» with the e-Comet account connected to your AI agent, or «Повторить». ' +
            'If it shows a working account or the step did not help, offer to report it. Never retry automatically.');
    if (rejection?.reason === 'ecomet_not_authenticated')
        return ('Open the e-Comet extension in your browser. If you see «Войти», select it and choose the e-Comet account connected to your AI agent. ' +
            'If you see only a key field, check for an extension update. If already signed in, run diagnostics.');
    if (rejection?.reason === 'user_not_available')
        return 'Check the signed-in e-Comet account in the extension. If it asks you to sign in, choose «Войти». If it repeats, offer to report it.';
    if (rejection?.reason === 'subject_mismatch')
        return ('The extension and plugin use different e-Comet accounts. Ask the user which account is the right one. ' +
            'To change the extension: choose «Выйти» if it shows another account, then «Войти» with the e-Comet account connected to your AI agent; if you see only a key field, check for an extension update. ' +
            'If the extension has the right account, connect the AI agent to that account instead.');
    if (rejection?.reason === 'user_mismatch')
        return ('Open the e-Comet icon in Chrome and check which user is signed in to the extension. ' +
            'The job was created by a different e-Comet user than the one signed in to the extension.');
    const skew = rejection?.skewMinutes === undefined ? '' : ` by about ${rejection.skewMinutes} minutes`;
    if (rejection?.reason === 'device_clock_ahead')
        return (`This computer's clock runs ahead${skew}, so the extension saw the browser job as expired. ` +
            'Ask the user to sync the system clock.');
    if (rejection?.reason === 'device_clock_behind')
        return (`This computer's clock runs behind${skew}, so the browser job looked issued in the future. ` +
            'Ask the user to sync the system clock.');
    if (rejection?.reason === 'storage_unavailable')
        return 'The browser could not read or write the extension storage. Ask the user to restart the browser. If it repeats, offer to report it.';
    return undefined;
};
export const safeProblemText = (value) => {
    if (!isRecord(value))
        return {};
    const title = isBoundedProblemText(value.title) ? value.title : undefined;
    const detail = isBoundedProblemText(value.detail) ? value.detail : undefined;
    return {
        ...(title === undefined ? {} : { title }),
        ...(detail === undefined ? {} : { detail }),
    };
};
export const browserJobRejectionDetails = (error) => {
    // Only this process sets the field, and only with a parsed rejection; parsing it again restores its type.
    const browserJobRejection = error instanceof ToolExecutionError && error.details?.browserJobRejection
        ? parseBrowserJobRejection('BROWSER_JOB_REJECTED', error.details.browserJobRejection)
        : undefined;
    return browserJobRejection ? { browserJobRejection } : undefined;
};
