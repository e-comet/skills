import { isRequestNotSent, ToolExecutionError } from '../../shared/coded-error.mjs';
import { StorageUnavailableError } from '../../shared/storage-unavailable.mjs';
import { isHttpStatus, isNonNegativeSafeInteger, isOneOf, isRecord } from '../../shared/values.mjs';
import { BROWSER_JOB_EXCHANGE_STATES, BROWSER_JOB_INVALID_JOB_DIAGNOSTICS, BROWSER_JOB_STORAGE_DIAGNOSTICS, DEVICE_CLOCK_REASONS, MAX_RETRY_AFTER_SECONDS, parseBrowserJobRejection, safeProblemText, } from '../failures/rejection.mjs';
import { DESCRIPTOR_RULES } from '../failures/vocabulary.mjs';
export const JOB_FAILURE_STAGES = ['arguments', 'extension', 'authorization', 'local', 'storage'];
export const JOB_FAILURE_REASONS = [
    'invalid_job_reference',
    'extension_update_required',
    'bridge_unavailable',
    'ozon_busy',
    'ecomet_not_authenticated',
    'activation_storage_unavailable',
    'activation_profile_unavailable',
    'authentication_required',
    'user_mismatch',
    'user_not_available',
    'subject_mismatch',
    'job_not_found',
    'rate_limited',
    'service_unavailable',
    'network',
    'deadline',
    'invalid_response',
    'invalid_format',
    'invalid_algorithm',
    'invalid_signature',
    'issuer_mismatch',
    'audience_mismatch',
    'expired',
    'invalid_job',
    'public_key_not_configured',
    'job_id_mismatch',
    'job_type_mismatch',
    'token_reuse',
    'device_clock_ahead',
    'device_clock_behind',
    'storage_unavailable',
    'session_changed',
    'cancelled',
    'account_unavailable',
    'capacity',
    'unknown',
];
export const JOB_FAILURE_NEXT_ACTIONS = [
    'correct_arguments',
    'update_extension',
    'check_bridge',
    'wait_for_ozon',
    'check_sign_in',
    'recover_profile',
    'match_user',
    'ask_before_new_job',
    'wait_for_service',
    'check_storage',
    'check_existing_run',
    'report_problem',
    'stop',
];
const SAFE_CODE = /^[A-Z][A-Z0-9_]{2,63}$/;
const RETRY_ALLOWED_ACTIONS = new Set([
    'update_extension',
    'check_bridge',
    'wait_for_ozon',
    'check_sign_in',
    'match_user',
    'recover_profile',
    'check_storage',
    'wait_for_service',
]);
const DEFAULT_NEXT_ACTION = {
    invalid_job_reference: 'correct_arguments',
    extension_update_required: 'update_extension',
    bridge_unavailable: 'check_bridge',
    ozon_busy: 'wait_for_ozon',
    ecomet_not_authenticated: 'check_sign_in',
    activation_storage_unavailable: 'recover_profile',
    activation_profile_unavailable: 'recover_profile',
    authentication_required: 'check_sign_in',
    user_mismatch: 'match_user',
    user_not_available: 'check_sign_in',
    subject_mismatch: 'match_user',
    job_not_found: 'ask_before_new_job',
    rate_limited: 'wait_for_service',
    service_unavailable: 'wait_for_service',
    network: 'wait_for_service',
    deadline: 'check_existing_run',
    invalid_response: 'report_problem',
    invalid_format: 'report_problem',
    invalid_algorithm: 'report_problem',
    invalid_signature: 'report_problem',
    issuer_mismatch: 'report_problem',
    audience_mismatch: 'report_problem',
    expired: 'ask_before_new_job',
    invalid_job: 'report_problem',
    public_key_not_configured: 'report_problem',
    job_id_mismatch: 'report_problem',
    job_type_mismatch: 'correct_arguments',
    token_reuse: 'check_existing_run',
    device_clock_ahead: 'report_problem',
    device_clock_behind: 'report_problem',
    storage_unavailable: 'report_problem',
    session_changed: 'check_sign_in',
    cancelled: 'stop',
    account_unavailable: 'recover_profile',
    capacity: 'wait_for_service',
    unknown: 'report_problem',
};
const DEFAULT_MESSAGE = {
    invalid_job_reference: 'Invalid job_id. Copy job_id from this tool’s browser_job result without extra authorization fields.',
    extension_update_required: 'Update the e-Comet Chrome extension to run browser jobs by job_id.',
    bridge_unavailable: 'The e-Comet local bridge could not reach the Chrome extension.',
    ozon_busy: 'Another Ozon operation is already active. Wait for it to finish before retrying this job_id.',
    ecomet_not_authenticated: 'Open the e-Comet icon in Chrome and sign in to the e-Comet account connected to this AI agent.',
    activation_storage_unavailable: 'The extension could not read its activation storage. Run e_comet_diagnose or restart Chrome.',
    activation_profile_unavailable: 'The extension could not verify the e-Comet profile. Run e_comet_diagnose once to attempt recovery.',
    authentication_required: 'Sign in through the e-Comet icon in Chrome, then retry.',
    user_mismatch: 'Open the e-Comet icon in Chrome and check which user is signed in to the extension. The job belongs to a different e-Comet user.',
    user_not_available: 'Open the e-Comet icon in Chrome and verify your sign-in state.',
    subject_mismatch: 'The e-Comet extension and AI agent use different accounts. Open the e-Comet icon in Chrome to match accounts.',
    job_not_found: 'The browser job was not found or has expired. Ask the user before requesting a new browser_job.',
    rate_limited: 'The service rate-limited the browser job lookup. Wait briefly before retrying this job_id.',
    service_unavailable: 'The browser job service is temporarily unavailable. Wait briefly before retrying this job_id.',
    network: 'Could not reach the browser job service. Wait briefly before retrying this job_id.',
    deadline: 'The browser job authorization timed out before its result was confirmed. Check the existing run before retrying.',
    invalid_response: 'The browser job service returned an invalid response.',
    invalid_format: 'The signed browser job had an invalid format.',
    invalid_algorithm: 'The signed browser job used an unsupported signing algorithm.',
    invalid_signature: 'The signed browser job failed signature verification.',
    issuer_mismatch: 'The signed browser job issuer did not match.',
    audience_mismatch: 'The signed browser job audience did not match.',
    expired: 'The signed browser job has expired. Ask the user before requesting a new browser_job.',
    invalid_job: 'The signed browser job descriptor is invalid.',
    public_key_not_configured: 'The extension is missing its browser-job verification key.',
    job_id_mismatch: 'The returned browser job did not match the requested job_id.',
    job_type_mismatch: 'The returned browser job type did not match the selected tool.',
    token_reuse: 'This browser job authorization was already registered in this browser profile. Check the existing run.',
    device_clock_ahead: 'This computer’s clock runs ahead of the browser job expiry. Sync the system clock.',
    device_clock_behind: 'This computer’s clock runs behind the browser job issue time. Sync the system clock.',
    storage_unavailable: 'Required storage is unavailable.',
    session_changed: 'The active e-Comet session in Chrome changed during authorization. Check the sign-in via the Chrome extension icon.',
    cancelled: 'The browser job authorization was cancelled.',
    account_unavailable: 'Extension account storage is temporarily unavailable. Check the e-Comet extension in Chrome.',
    capacity: 'Too many browser job authorizations are pending. Wait for active work to finish before retrying.',
    unknown: 'Browser job authorization failed with an unknown outcome.',
};
const USER_MISMATCH_CHROME_HINT = 'Open the e-Comet icon in Chrome and check which user is signed in to the extension (do not share account details in chat).';
export const jobRetryDisposition = (failure) => {
    if (failure.reason === 'job_not_found')
        return 'requires_new_authorization';
    if (failure.retryable === false ||
        failure.reason === 'expired' ||
        failure.reason === 'session_changed' ||
        failure.reason === 'cancelled' ||
        failure.reason === 'invalid_job_reference' ||
        failure.reason === 'token_reuse' ||
        failure.exchangeState === 'received' ||
        failure.exchangeState === 'unknown')
        return 'forbidden';
    if ((failure.exchangeState === 'not_started' || failure.exchangeState === 'not_received') &&
        RETRY_ALLOWED_ACTIONS.has(failure.nextAction))
        return 'allowed';
    return 'forbidden';
};
const narrowReason = (value) => (isOneOf(JOB_FAILURE_REASONS, value) ? value : 'unknown');
const narrowStage = (value) => (isOneOf(JOB_FAILURE_STAGES, value) ? value : 'authorization');
const narrowExchangeState = (value, fallback) => isOneOf(BROWSER_JOB_EXCHANGE_STATES, value) ? value : fallback;
const nextActionFor = (reason, stage, exchangeState) => {
    if (reason === 'storage_unavailable' && stage === 'storage')
        return 'check_storage';
    if (reason === 'unknown' && exchangeState === 'unknown')
        return 'check_existing_run';
    if (reason === 'deadline' && exchangeState === 'not_started')
        return 'wait_for_service';
    return DEFAULT_NEXT_ACTION[reason];
};
export const jobFailure = (input) => {
    const code = SAFE_CODE.test(input.code) ? input.code : 'BROWSER_JOB_REJECTED';
    const stage = narrowStage(input.stage);
    const reason = narrowReason(input.reason);
    const exchangeState = narrowExchangeState(input.exchangeState, 'unknown');
    const nextAction = nextActionFor(reason, stage, exchangeState);
    const retryDisposition = jobRetryDisposition({ reason, exchangeState, nextAction });
    const retryable = retryDisposition === 'allowed';
    const problem = safeProblemText({ title: input.title, detail: input.detail });
    const baseMessage = problem.title && problem.detail
        ? `${problem.title}\n${problem.detail}`
        : typeof input.message === 'string' && input.message.length > 0
            ? input.message
            : DEFAULT_MESSAGE[reason];
    const message = reason === 'user_mismatch' && !baseMessage.toLowerCase().includes('chrome')
        ? `${baseMessage}\n${USER_MISMATCH_CHROME_HINT}`
        : baseMessage;
    const httpStatus = isHttpStatus(input.httpStatus) ? input.httpStatus : undefined;
    const retryAfterSeconds = isNonNegativeSafeInteger(input.retryAfterSeconds) && input.retryAfterSeconds <= MAX_RETRY_AFTER_SECONDS
        ? input.retryAfterSeconds
        : undefined;
    const validDiagnostic = (reason === 'invalid_job' && BROWSER_JOB_INVALID_JOB_DIAGNOSTICS.has(input.diagnostic)) ||
        (reason === 'storage_unavailable' && BROWSER_JOB_STORAGE_DIAGNOSTICS.has(input.diagnostic))
        ? input.diagnostic
        : undefined;
    const skewMinutes = isOneOf(DEVICE_CLOCK_REASONS, reason) && isNonNegativeSafeInteger(input.skewMinutes) && input.skewMinutes <= 1_000_000
        ? input.skewMinutes
        : undefined;
    const rule = isOneOf(DESCRIPTOR_RULES, input.rule) ? input.rule : undefined;
    const releaseError = input.releaseError && SAFE_CODE.test(input.releaseError.code)
        ? {
            code: input.releaseError.code,
            ...(typeof input.releaseError.message === 'string' && input.releaseError.message.length > 0
                ? { message: input.releaseError.message }
                : {}),
        }
        : undefined;
    return {
        ok: false,
        code,
        stage,
        reason,
        exchangeState,
        nextAction,
        retryable,
        message,
        ...(httpStatus === undefined ? {} : { httpStatus }),
        ...(retryAfterSeconds === undefined ? {} : { retryAfterSeconds }),
        ...(validDiagnostic === undefined ? {} : { diagnostic: validDiagnostic }),
        ...(skewMinutes === undefined ? {} : { skewMinutes }),
        ...(rule === undefined ? {} : { rule }),
        ...(releaseError === undefined ? {} : { releaseError }),
    };
};
export const isJobFailure = (value) => isRecord(value) &&
    value.ok === false &&
    typeof value.code === 'string' &&
    isOneOf(JOB_FAILURE_STAGES, value.stage) &&
    isOneOf(JOB_FAILURE_REASONS, value.reason) &&
    isOneOf(BROWSER_JOB_EXCHANGE_STATES, value.exchangeState) &&
    isOneOf(JOB_FAILURE_NEXT_ACTIONS, value.nextAction) &&
    typeof value.retryable === 'boolean' &&
    typeof value.message === 'string';
export const jobFailureFromError = (error, fallback = {}) => {
    const defaultStage = fallback.stage ?? 'authorization';
    const defaultExchange = fallback.exchangeState ?? 'unknown';
    if (error instanceof StorageUnavailableError) {
        return jobFailure({
            code: error.code,
            stage: 'storage',
            reason: 'storage_unavailable',
            exchangeState: 'not_started',
            message: error.message,
        });
    }
    if (!(error instanceof ToolExecutionError)) {
        return jobFailure({
            code: 'BROWSER_JOB_REJECTED',
            stage: defaultStage,
            reason: 'unknown',
            exchangeState: defaultExchange,
            message: error instanceof Error && error.message ? error.message : undefined,
        });
    }
    const details = isRecord(error.details) ? error.details : {};
    const rejection = parseBrowserJobRejection(error.code, details.browserJobRejection);
    const problem = safeProblemText(details);
    if (rejection) {
        const exchangeState = rejection.exchangeState ??
            (rejection.reason === 'ecomet_not_authenticated' ||
                rejection.reason === 'activation_storage_unavailable' ||
                rejection.reason === 'activation_profile_unavailable' ||
                rejection.reason === 'ozon_busy' ||
                rejection.reason === 'capacity'
                ? 'not_started'
                : rejection.reason === 'token_reuse' ||
                    rejection.reason === 'job_id_mismatch' ||
                    rejection.reason === 'job_type_mismatch' ||
                    rejection.reason === 'invalid_format' ||
                    rejection.reason === 'invalid_algorithm' ||
                    rejection.reason === 'invalid_signature' ||
                    rejection.reason === 'issuer_mismatch' ||
                    rejection.reason === 'audience_mismatch' ||
                    rejection.reason === 'subject_mismatch' ||
                    rejection.reason === 'expired' ||
                    rejection.reason === 'invalid_job' ||
                    rejection.reason === 'device_clock_ahead' ||
                    rejection.reason === 'device_clock_behind'
                    ? 'received'
                    : defaultExchange);
        return jobFailure({
            code: error.code,
            stage: error.stage === 'extension' || error.stage === 'local' || error.stage === 'storage' ? error.stage : 'authorization',
            reason: rejection.reason,
            exchangeState,
            message: error.message,
            title: problem.title,
            detail: problem.detail,
            httpStatus: rejection.httpStatus,
            retryAfterSeconds: rejection.retryAfterSeconds,
            diagnostic: rejection.diagnostic,
            skewMinutes: rejection.skewMinutes,
        });
    }
    if (error.code === 'EXTENSION_UPDATE_REQUIRED' ||
        details.reason === 'extension_outdated' ||
        error.code === 'OZON_ANALYTICS_CAPABILITY_UNAVAILABLE' ||
        error.code === 'OZON_SEARCH_POSITIONS_CAPABILITY_UNAVAILABLE' ||
        error.code === 'OZON_TRENDS_CAPABILITY_UNAVAILABLE' ||
        fallback.reason === 'extension_update_required') {
        return jobFailure({
            code: error.code,
            stage: 'extension',
            reason: 'extension_update_required',
            exchangeState: 'not_started',
            message: error.message,
        });
    }
    if (error.code === 'AUTHORIZATION_SCOPE_CAPACITY_EXCEEDED') {
        return jobFailure({
            code: error.code,
            stage: 'local',
            reason: 'capacity',
            exchangeState: 'not_started',
            message: error.message,
        });
    }
    if (error.code === 'OZON_ADMISSION_CAPACITY_EXHAUSTED' && error.stage === 'local') {
        return jobFailure({
            code: error.code,
            stage: 'local',
            reason: 'ozon_busy',
            exchangeState: 'not_started',
            message: error.message,
        });
    }
    if (error.code === 'LOCAL_STORAGE_UNAVAILABLE') {
        return jobFailure({
            code: error.code,
            stage: 'storage',
            reason: 'storage_unavailable',
            exchangeState: 'not_started',
            message: error.message,
        });
    }
    if (error.code === 'BROWSER_JOB_TYPE_MISMATCH') {
        return jobFailure({
            code: error.code,
            stage: 'authorization',
            reason: 'job_type_mismatch',
            exchangeState: 'received',
            message: error.message,
        });
    }
    if (error.code === 'BROWSER_JOB_AUTHORIZATION_TIMEOUT') {
        return jobFailure({
            code: error.code,
            stage: 'extension',
            reason: 'deadline',
            exchangeState: 'unknown',
            message: error.message,
        });
    }
    if (error.code === 'INVALID_TOOL_ARGUMENTS') {
        return jobFailure({
            code: error.code,
            stage: 'arguments',
            reason: 'invalid_job_reference',
            exchangeState: 'not_started',
            message: error.message,
        });
    }
    if (error.code === 'BROWSER_JOB_DESCRIPTOR_INVALID') {
        return jobFailure({
            code: error.code,
            stage: 'authorization',
            reason: 'invalid_job',
            exchangeState: 'received',
            rule: typeof details.rule === 'string' ? details.rule : undefined,
            message: error.message,
        });
    }
    if (error.code === 'EXTENSION_DISCONNECTED' || error.code.startsWith('BRIDGE_')) {
        const notStarted = isRequestNotSent(error) || error.stage === 'local' || fallback.exchangeState === 'not_started';
        const base = jobFailure({
            code: error.code,
            stage: error.stage === 'local' ? 'local' : 'extension',
            reason: 'bridge_unavailable',
            exchangeState: notStarted ? 'not_started' : 'unknown',
            message: error.message,
        });
        return notStarted && error.retryable === false ? { ...base, retryable: false } : base;
    }
    if (error.code === 'OZON_AUTHORIZATION_REJECTED' && typeof details.rule === 'string') {
        return jobFailure({
            code: error.code,
            stage: 'authorization',
            reason: 'invalid_job',
            exchangeState: 'received',
            rule: details.rule,
            message: error.message,
        });
    }
    return jobFailure({
        code: error.code,
        stage: narrowStage(error.stage === 'arguments' || error.stage === 'extension' || error.stage === 'local' || error.stage === 'storage'
            ? error.stage
            : defaultStage),
        reason: 'unknown',
        exchangeState: defaultExchange,
        message: error.message,
        title: problem.title,
        detail: problem.detail,
    });
};
