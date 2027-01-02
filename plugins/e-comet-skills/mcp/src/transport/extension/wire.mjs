import { JOB_BY_ID_CAPABILITY } from './browser-job-reference.mjs';
import { hasExactOwnKeys, hasOnlyOwnKeys, hasOwnKeys, isCanonicalIsoDay, isHttpStatus, isNonNegativeSafeInteger, isOneOf, isPositiveSafeInteger, isRecord, isUnknownArray, } from '../../shared/values.mjs';
// Словарь протокола с расширением. Те же имена объявлены enum'ами в
// расширении (src/local-agent-protocol.ts) и закреплены в
// contracts/local-agent-contract.json, поэтому расхождение ловится контрактными
// тестами в обоих репозиториях, а не молчаливым игнорированием сообщения.
export const MESSAGE_TYPES = {
    // local MCP -> расширение
    hello: 'hello',
    wbFetch: 'wb_fetch',
    browserJobAuthorize: 'browser_job_authorize',
    browserJobAuthorizationRelease: 'browser_job_authorization_release',
    diagnosticSnapshot: 'diagnostic_snapshot',
    ozonPromotionOperation: 'ozon_seller_promotion_report_operation',
    ozonPromotionPackageOperation: 'ozon_seller_promotion_reports_operation',
    ozonPromotionStreamAck: 'ozon_seller_promotion_report_stream_ack',
    ozonAnalyticsOperation: 'ozon_seller_analytics_report_operation',
    ozonAnalyticsStreamAck: 'ozon_seller_analytics_report_stream_ack',
    ozonSearchPositionsOperation: 'ozon_search_positions_operation',
    ozonSellerCategoryTrendsOperation: 'ozon_seller_category_trends_operation',
    // расширение -> local MCP
    helloAck: 'hello_ack',
    wbFetchResult: 'wb_fetch_result',
    wbFetchStreamStart: 'wb_fetch_stream_start',
    wbFetchStreamChunk: 'wb_fetch_stream_chunk',
    wbFetchStreamEnd: 'wb_fetch_stream_end',
    browserJobAuthorizeResult: 'browser_job_authorize_result',
    browserJobAuthorizationReleaseResult: 'browser_job_authorization_release_result',
    diagnosticSnapshotResult: 'diagnostic_snapshot_result',
    ozonReportPhase: 'ozon_seller_report_phase',
    ozonPromotionStreamStart: 'ozon_seller_promotion_report_stream_start',
    ozonPromotionStreamChunk: 'ozon_seller_promotion_report_stream_chunk',
    ozonPromotionStreamEnd: 'ozon_seller_promotion_report_stream_end',
    ozonPromotionResult: 'ozon_seller_promotion_report_result',
    ozonAnalyticsStreamStart: 'ozon_seller_analytics_report_stream_start',
    ozonAnalyticsStreamChunk: 'ozon_seller_analytics_report_stream_chunk',
    ozonAnalyticsStreamEnd: 'ozon_seller_analytics_report_stream_end',
    ozonAnalyticsResult: 'ozon_seller_analytics_report_result',
    ozonSearchPositionsResult: 'ozon_search_positions_result',
    ozonSellerCategoryTrendsResult: 'ozon_seller_category_trends_result',
    error: 'error',
    // в обе стороны (heartbeat)
    ping: 'ping',
    pong: 'pong',
};
export const localMessage = (id, type, payload) => ({ id, type, payload });
// The extension validates this grant id separately from the broker-prefixed request id.
export const MAX_AUTHORIZATION_ID_LENGTH = 256;
export const DIAGNOSTIC_SNAPSHOT_CAPABILITY = 'diagnostic_snapshot_v1';
// Version 2 adds tab readiness and a downloaded update; an extension without this capability refuses version 2.
export const DIAGNOSTIC_SNAPSHOT_V2_CAPABILITY = 'diagnostic_snapshot_v2';
// An explicit probe may ask the extension to restore a missing profile (`recoverProfile`); valid only with version 2.
export const PROFILE_RECOVERY_CAPABILITY = 'diagnostic_snapshot_profile_recovery_v1';
// A downloaded extension update waiting to be applied, in version 2 snapshots (a plain Chrome version).
export const PENDING_UPDATE_VERSION_PATTERN = /^\d{1,9}(\.\d{1,9}){0,3}$/;
export const CLIENT_TO_EXTENSION_MESSAGE_TYPES = [
    MESSAGE_TYPES.browserJobAuthorize,
    MESSAGE_TYPES.browserJobAuthorizationRelease,
    MESSAGE_TYPES.diagnosticSnapshot,
    MESSAGE_TYPES.hello,
    MESSAGE_TYPES.ping,
    // Ответ на heartbeat расширения. Отсутствие pong в этом списке означало, что
    // расширение отвергало наш ответ как UNKNOWN_MESSAGE_TYPE раз в 20 секунд.
    MESSAGE_TYPES.pong,
    MESSAGE_TYPES.wbFetch,
];
export const EXTENSION_TO_CLIENT_MESSAGE_TYPES = [
    MESSAGE_TYPES.browserJobAuthorizeResult,
    MESSAGE_TYPES.browserJobAuthorizationReleaseResult,
    MESSAGE_TYPES.diagnosticSnapshotResult,
    MESSAGE_TYPES.error,
    MESSAGE_TYPES.helloAck,
    MESSAGE_TYPES.ping,
    MESSAGE_TYPES.pong,
    MESSAGE_TYPES.wbFetchResult,
    MESSAGE_TYPES.wbFetchStreamStart,
    MESSAGE_TYPES.wbFetchStreamChunk,
    MESSAGE_TYPES.wbFetchStreamEnd,
];
export const OZON_PROMOTION_CAPABILITY = 'ozon_seller_promotion_report@1';
export const OZON_PROMOTION_PACKAGE_CAPABILITY = 'ozon_seller_promotion_reports@1';
export const OZON_BESTSELLERS_CAPABILITY = 'ozon_seller_bestsellers_report@1';
export const OZON_ANALYTICS_CAPABILITY = 'ozon_seller_analytics_report@1';
// Supported floor for the released singular @1 contract, not the first build that advertised it.
// Package tools require 1.5.7 separately; raising their floor must not change singular guidance
// or its public error-details schema. Runtime admission checks the advertised capability.
export const OZON_PROMOTION_MIN_EXTENSION_VERSION = '1.5.6';
// Единственный поддерживаемый канал обновления расширения.
export const EXTENSION_UPDATE_URL = 'https://chromewebstore.google.com/detail/e-comet/apeallgchpgibifmbgefkhifidihmodh';
export const OZON_PROMOTION_CLIENT_MESSAGE_TYPES = [MESSAGE_TYPES.ozonPromotionOperation, MESSAGE_TYPES.ozonPromotionStreamAck];
export const OZON_PROMOTION_SERVER_MESSAGE_TYPES = [
    MESSAGE_TYPES.ozonPromotionStreamStart,
    MESSAGE_TYPES.ozonPromotionStreamChunk,
    MESSAGE_TYPES.ozonPromotionStreamEnd,
    MESSAGE_TYPES.ozonPromotionResult,
];
export const OZON_ANALYTICS_CLIENT_MESSAGE_TYPES = [MESSAGE_TYPES.ozonAnalyticsOperation, MESSAGE_TYPES.ozonAnalyticsStreamAck];
export const OZON_ANALYTICS_SERVER_MESSAGE_TYPES = [
    MESSAGE_TYPES.ozonAnalyticsStreamStart,
    MESSAGE_TYPES.ozonAnalyticsStreamChunk,
    MESSAGE_TYPES.ozonAnalyticsStreamEnd,
    MESSAGE_TYPES.ozonAnalyticsResult,
];
export const OZON_ANALYTICS_TERMINAL_CODE_STAGES = {
    OZON_AUTHORIZATION_REJECTED: 'authorization',
    OZON_ADMISSION_CAPACITY_EXHAUSTED: 'extension',
    OZON_ROUTE_NOT_READY: 'route',
    OZON_ANALYTICS_CAPABILITY_UNAVAILABLE: 'context',
    OZON_CONTEXT_CHANGED: 'context',
    PREFLIGHT_FAILED: 'preflight',
    CREATE_REJECTED: 'create',
    CREATE_SERVICE_UNAVAILABLE: 'create',
    CREATE_OUTCOME_UNKNOWN: 'create',
    POLL_FAILED: 'poll',
    POLL_EXHAUSTED: 'poll',
    REPORT_TERMINAL_FAILURE: 'poll',
    DOWNLOAD_REJECTED: 'download',
    OZON_RATE_LIMITED: 'rate_limit',
    ARTIFACT_REJECTED: 'artifact',
    OZON_EXECUTION_INTERRUPTED: 'execution',
    OPERATION_CANCELLED: 'cancelled',
    OPERATION_DEADLINE_EXCEEDED: 'deadline',
};
// Позиции — пакет без create, фаз и потоков: только терминальный результат на каждый запрос.
export const OZON_SEARCH_POSITIONS_CAPABILITY = 'ozon_search_positions@1';
export const OZON_SEARCH_POSITIONS_TERMINAL_CODE_STAGES = {
    OZON_AUTHORIZATION_REJECTED: 'authorization',
    OZON_ADMISSION_CAPACITY_EXHAUSTED: 'extension',
    OZON_ROUTE_NOT_READY: 'route',
    OZON_SEARCH_POSITIONS_CAPABILITY_UNAVAILABLE: 'context',
    OZON_CONTEXT_CHANGED: 'context',
    PREFLIGHT_FAILED: 'preflight',
    OZON_REGION_UNAVAILABLE: 'preflight',
    OZON_SKU_LIMIT_EXCEEDED: 'preflight',
    POLL_FAILED: 'poll',
    POLL_EXHAUSTED: 'poll',
    OZON_SEARCH_FAILED: 'poll',
    OZON_RATE_LIMITED: 'rate_limit',
    OPERATION_CANCELLED: 'cancelled',
    OPERATION_DEADLINE_EXCEEDED: 'deadline',
};
export const OZON_TRENDS_CAPABILITY = 'ozon_seller_category_trends@1';
export const OZON_TRENDS_TERMINAL_CODE_STAGES = {
    OZON_AUTHORIZATION_REJECTED: 'authorization',
    OZON_ADMISSION_CAPACITY_EXHAUSTED: 'extension',
    OZON_ROUTE_NOT_READY: 'route',
    OZON_TRENDS_CAPABILITY_UNAVAILABLE: 'context',
    OZON_CONTEXT_CHANGED: 'context',
    PREFLIGHT_FAILED: 'preflight',
    OZON_TRENDS_ACCESS_DENIED: 'preflight',
    OZON_TRENDS_CATEGORY_UNAVAILABLE: 'preflight',
    OZON_TRENDS_READ_FAILED: 'execution',
    OZON_TRENDS_RESPONSE_INVALID: 'execution',
    OZON_RATE_LIMITED: 'rate_limit',
    OPERATION_CANCELLED: 'cancelled',
    OPERATION_DEADLINE_EXCEEDED: 'deadline',
};
export const SELLER_CARD_COMPARISON_CAPABILITY = 'wb_seller_card_comparison@1';
export const SELLER_PROMOTION_PRODUCTS_CAPABILITY = 'seller_promotion_products@1';
export const SELLER_LIST_ORGS_CAPABILITY = 'wb_seller_list_orgs@1';
export const COMPARISON_STAGES = ['list_orgs', 'compare', 'create_xlsx', 'poll_xlsx', 'download_xlsx'];
export const COMPARISON_PERIODS = ['today', 'week', 'month', 'quarter'];
export const MAX_COMPARISON_PERIOD_DAYS = 90;
export const MILLISECONDS_PER_DAY = 86_400_000;
const COMPARISON_CALENDAR_MODES = ['calendar', 'buttons', 'unknown'];
export const parseComparisonDates = (value) => {
    if (!isRecord(value) || !hasExactOwnKeys(value, ['dateFrom', 'dateTo']))
        return;
    const { dateFrom, dateTo } = value;
    if (isCanonicalIsoDay(dateFrom) &&
        isCanonicalIsoDay(dateTo) &&
        dateFrom <= dateTo &&
        Date.parse(dateTo) - Date.parse(dateFrom) < MAX_COMPARISON_PERIOD_DAYS * MILLISECONDS_PER_DAY) {
        return { dateFrom, dateTo };
    }
};
export const parseComparisonPeriod = (value) => isOneOf(COMPARISON_PERIODS, value) ? value : parseComparisonDates(value);
export const parseComparisonDateBasis = (value) => {
    if (isRecord(value) &&
        hasExactOwnKeys(value, ['localToday', 'mode']) &&
        isCanonicalIsoDay(value.localToday) &&
        isOneOf(COMPARISON_CALENDAR_MODES, value.mode)) {
        return { localToday: value.localToday, mode: value.mode };
    }
};
export const parseComparisonArticles = (value) => {
    if (!isUnknownArray(value) || value.length < 2 || value.length > 5)
        return;
    const articles = Array.from(value);
    if (articles.every(isPositiveSafeInteger) && new Set(articles).size === articles.length)
        return articles;
};
export const COMPARISON_CREATE_OUTCOMES = ['not_sent', 'confirmed', 'rejected', 'unknown'];
export const COMPARISON_FILE_STATUSES = ['missing', 'WAITING', 'PROCESSING', 'RETRY', 'SUCCESS', 'FAILED'];
export const COMPARISON_ARCHIVE_MIME_TYPE = 'application/zip';
export const COMPARISON_LOCAL_MINUTE_PATTERN = '^\\d{4}-\\d{2}-\\d{2}T(?:[01]\\d|2[0-3]):[0-5]\\d[+-](?:[01]\\d|2[0-3]):[0-5]\\d$';
export const COMPARISON_FAILURE_CODE = 'SELLER_CARD_COMPARISON_FAILED';
export const COMPARISON_STREAM_DEADLINE = {
    stage: 'download_xlsx',
    code: 'SELLER_OPERATION_FAILED',
    reason: 'stream_deadline_expired',
};
export const COMPARISON_FAILURE_REASONS = [
    'access_denied',
    'access_unknown',
    'period_out_of_range',
    'period_unavailable',
    'cards_unavailable',
    'new_comparison_required',
    'history_charge_required',
    'comparison_limit',
    'export_limit',
    'rate_limited',
    'wb_refused',
    'outcome_unknown',
    'report_failed',
    'response_invalid',
    'download_refused',
];
const parseComparisonLimits = (value) => {
    if (!isRecord(value) ||
        !hasOwnKeys(value, ['availableComparisons']) ||
        !hasOnlyOwnKeys(value, ['availableComparisons', 'remainingInPeriod']) ||
        !isNonNegativeSafeInteger(value.availableComparisons))
        return;
    const { availableComparisons, remainingInPeriod } = value;
    if (!Object.hasOwn(value, 'remainingInPeriod'))
        return { availableComparisons };
    if (isNonNegativeSafeInteger(remainingInPeriod))
        return { availableComparisons, remainingInPeriod };
};
/** The comparison-only failure evidence carried by wb_fetch_result.response. */
export const parseComparisonFailure = (value) => {
    if (!isRecord(value) || !hasOwnKeys(value, ['code', 'reason', 'stage', 'createOutcome', 'orderOutcome']))
        return;
    const { code, reason, stage, createOutcome, orderOutcome } = value;
    if (code === COMPARISON_FAILURE_CODE &&
        isOneOf(COMPARISON_FAILURE_REASONS, reason) &&
        isOneOf(COMPARISON_STAGES, stage) &&
        isOneOf(COMPARISON_CREATE_OUTCOMES, createOutcome) &&
        isOneOf(COMPARISON_CREATE_OUTCOMES, orderOutcome)) {
        const hasLimits = Object.hasOwn(value, 'comparisonLimits');
        const beforeCompareWrite = stage === 'compare' && createOutcome === 'not_sent' && orderOutcome === 'not_sent';
        if (!beforeCompareWrite && (hasLimits || reason === 'history_charge_required'))
            return;
        const periodRefused = reason === 'period_out_of_range' || reason === 'period_unavailable';
        const hasBasis = Object.hasOwn(value, 'periodBasis');
        const hasDates = Object.hasOwn(value, 'dates');
        if (!hasBasis &&
            (hasDates || Object.hasOwn(value, 'nmIds') || periodRefused || (stage === 'compare' && createOutcome === 'confirmed')))
            return;
        const periodBasis = hasBasis ? parseComparisonDateBasis(value.periodBasis) : undefined;
        const nmIds = hasBasis ? parseComparisonArticles(value.nmIds) : undefined;
        const dates = hasDates ? parseComparisonDates(value.dates) : undefined;
        if (hasBasis &&
            (!periodBasis ||
                !nmIds ||
                !hasOwnKeys(value, ['org', 'nmIds']) ||
                stage !== 'compare' ||
                orderOutcome !== 'not_sent' ||
                (hasDates
                    ? !dates || periodRefused || beforeCompareWrite
                    : !beforeCompareWrite || (!periodRefused && reason !== 'access_unknown'))))
            return;
        const hasStatus = Object.hasOwn(value, 'httpStatus');
        const httpStatus = hasStatus ? value.httpStatus : undefined;
        if (hasStatus && !isHttpStatus(httpStatus))
            return;
        const failure = {
            code,
            reason,
            stage,
            createOutcome,
            orderOutcome,
            ...(periodBasis && nmIds ? { periodBasis, nmIds } : {}),
            ...(dates ? { dates } : {}),
            ...(typeof httpStatus === 'number' ? { httpStatus } : {}),
        };
        if (!hasLimits)
            return failure;
        if (reason !== 'new_comparison_required' && reason !== 'history_charge_required' && reason !== 'comparison_limit')
            return;
        const comparisonLimits = parseComparisonLimits(value.comparisonLimits);
        if (comparisonLimits)
            return { ...failure, comparisonLimits };
    }
};
export const WB_FILTERS_BY_QUERY_CAPABILITY = 'wb_filters_by_query@1';
export const EXTENSION_CAPABILITIES = [
    'wb_fetch',
    'browser_job',
    JOB_BY_ID_CAPABILITY,
    'seller_reviews',
    SELLER_LIST_ORGS_CAPABILITY,
    SELLER_CARD_COMPARISON_CAPABILITY,
    SELLER_PROMOTION_PRODUCTS_CAPABILITY,
    WB_FILTERS_BY_QUERY_CAPABILITY,
    DIAGNOSTIC_SNAPSHOT_CAPABILITY,
    DIAGNOSTIC_SNAPSHOT_V2_CAPABILITY,
    PROFILE_RECOVERY_CAPABILITY,
];
export const REQUIRED_JOB_CAPABILITIES = {
    product_card: ['browser_job', JOB_BY_ID_CAPABILITY, 'wb_fetch'],
    search_by_query: ['browser_job', JOB_BY_ID_CAPABILITY, 'wb_fetch'],
    check_by_query: ['browser_job', JOB_BY_ID_CAPABILITY, 'wb_fetch'],
    filters_by_query: ['browser_job', JOB_BY_ID_CAPABILITY, 'wb_fetch', WB_FILTERS_BY_QUERY_CAPABILITY],
    recommendations_by_product: ['browser_job', JOB_BY_ID_CAPABILITY, 'wb_fetch'],
    seller_reviews: ['browser_job', JOB_BY_ID_CAPABILITY, 'seller_reviews'],
    seller_card_comparison: ['browser_job', JOB_BY_ID_CAPABILITY, SELLER_CARD_COMPARISON_CAPABILITY],
    seller_list_orgs: ['browser_job', JOB_BY_ID_CAPABILITY, SELLER_LIST_ORGS_CAPABILITY],
    seller_promotion_products: ['browser_job', JOB_BY_ID_CAPABILITY, SELLER_PROMOTION_PRODUCTS_CAPABILITY],
    ozon_seller_promotion_report: ['browser_job', JOB_BY_ID_CAPABILITY, OZON_PROMOTION_CAPABILITY],
    ozon_seller_promotion_reports: ['browser_job', JOB_BY_ID_CAPABILITY, OZON_PROMOTION_PACKAGE_CAPABILITY],
    ozon_seller_analytics_report: ['browser_job', JOB_BY_ID_CAPABILITY, OZON_ANALYTICS_CAPABILITY],
    ozon_seller_bestsellers_report: ['browser_job', JOB_BY_ID_CAPABILITY, OZON_BESTSELLERS_CAPABILITY],
    ozon_search_positions: ['browser_job', JOB_BY_ID_CAPABILITY, OZON_SEARCH_POSITIONS_CAPABILITY],
    ozon_seller_category_trends: ['browser_job', JOB_BY_ID_CAPABILITY, OZON_TRENDS_CAPABILITY],
};
// Стадия операции продавца внутри payload'а `wb_fetch`. Расширение решает по ней,
// какой admission применить, поэтому набор объявлен enum'ом SellerOperationStage в
// src/local-agent-protocol.ts и закреплён в контракте наравне с именами сообщений.
export const SELLER_OPERATION_STAGES = {
    create: 'create',
    poll: 'poll',
    download: 'download',
    detail: 'detail',
    probeFile: 'probe_file',
    generateFile: 'generate_file',
    fetchFile: 'fetch_file',
};
// Promotion stages carry `promotionIndex` and a `fileKind` (all but `detail`); review stages carry the export keys.
export const SELLER_PROMOTION_STAGES = [
    SELLER_OPERATION_STAGES.detail,
    SELLER_OPERATION_STAGES.probeFile,
    SELLER_OPERATION_STAGES.generateFile,
    SELLER_OPERATION_STAGES.fetchFile,
];
export const PROMOTION_GENERATE_OUTCOME_UNKNOWN = 'PROMOTION_GENERATE_OUTCOME_UNKNOWN';
export const SELLER_PROMOTION_FILE_KINDS = ['eligible', 'participating', 'excluded'];
export const isSellerOperationStage = (value) => Object.values(SELLER_OPERATION_STAGES).includes(value);
// A seller export creates, polls and downloads many reports under one signed scope, so the generic
// single-round-trip ceiling would expire it mid-job. Its executor stops one poll cadence before this
// deadline, so the scope outlives the work instead of cancelling it.
export const SELLER_SCOPE_DURATION_MS = 60 * 60 * 1000;
// The longest message an extension error may carry into a tool answer.
export const MAX_SAFE_MESSAGE_LENGTH = 500;
// Коды внутри `wb_fetch_result.response.code`.
export const FETCH_ERROR_CODES = {
    browserJobExpired: 'BROWSER_JOB_EXPIRED',
    browserJobNotAuthorized: 'BROWSER_JOB_NOT_AUTHORIZED',
    browserJobRequired: 'BROWSER_JOB_REQUIRED',
    browserJobUrlNotAllowed: 'BROWSER_JOB_URL_NOT_ALLOWED',
    duplicateRequestId: 'DUPLICATE_REQUEST_ID',
    sessionClosed: 'SESSION_CLOSED',
    tooManyPendingRequests: 'TOO_MANY_PENDING_REQUESTS',
    wbFetchTimeout: 'WB_FETCH_TIMEOUT',
    wbNotAuthenticated: 'WB_NOT_AUTHENTICATED',
};
// Подмножество, требующее свежей авторизации: попадает в stage `authorization`.
export const AUTHORIZATION_FETCH_ERROR_CODES = [
    FETCH_ERROR_CODES.browserJobNotAuthorized,
    FETCH_ERROR_CODES.browserJobExpired,
    FETCH_ERROR_CODES.browserJobUrlNotAllowed,
];
// Коды, при которых повтор имеет смысл. Из авторизационных это только два: исчерпанный URL-бюджет
// новой попыткой не лечится. Рейт-лимит кабинета сюда же, хотя авторизации не касается: это ровно то
// состояние, которое лечится ожиданием, и пакет он останавливает, а не запрещает повторить позже.
// Флаг ниоткуда не запускает автоповтор — он сообщает вызывающему, стоит ли пробовать снова.
export const RETRYABLE_FETCH_ERROR_CODES = [
    FETCH_ERROR_CODES.browserJobNotAuthorized,
    FETCH_ERROR_CODES.browserJobExpired,
    'SELLER_CABINET_RATE_LIMITED',
];
export const UNCLASSIFIED_FETCH_ERROR_CODE = 'WB_FETCH_FAILED';
// Optional closed evidence beside `code`/`error` in `wb_fetch_result.response` (contract `wbFetchResultFields`).
// An older extension sends none of it; an unknown value is dropped, never shown.
export const WB_FETCH_TIMEOUT_PHASES = ['no_tab', 'tab_loading', 'reload_backoff', 'reload_failed', 'not_sent', 'sent_no_answer'];
export const SELLER_FAILURE_REASONS = {
    SELLER_STATE_UNAVAILABLE: ['probe_cooling_down', 'restore_unresolved', 'storage_failed'],
    ENTITY_SELECTION_REQUIRED: ['multiple_seller_documents', 'comparison_orphan'],
    SELLER_AUTH_UNAVAILABLE: ['access_token_missing', 'seller_token_missing', 'both_missing', 'header_too_long', 'reader_failed'],
};
export const SELLER_FAILURE_CLASSES = ['network', 'status', 'envelope', 'script'];
export const WBAAS_RECOVERY_OUTCOMES = [
    'proactive_refresh_started',
    'refreshed_and_retried',
    'refresh_failed',
    'service_unavailable',
    'retry_skipped_aborted',
    'retried_after_shared_refresh',
    'page_throttled',
];
// Parse boundary: `value` comes from the extension and is narrowed here.
export const wbaasRecoveryOutcome = (value) => isRecord(value) && isOneOf(WBAAS_RECOVERY_OUTCOMES, value.outcome) ? value.outcome : undefined;
// Numeric Ozon evidence is deliberately narrower than free-form diagnostic details.
export const isOzonAnalyticsTerminalDetails = (code, value) => code === 'REPORT_TERMINAL_FAILURE' &&
    isRecord(value) &&
    hasExactOwnKeys(value, ['marketplaceErrorCode']) &&
    typeof value.marketplaceErrorCode === 'number' &&
    Number.isSafeInteger(value.marketplaceErrorCode) &&
    value.marketplaceErrorCode >= -2147483648 &&
    value.marketplaceErrorCode <= 2147483647;
export const isOzonExecutionInterruptionDetails = (code, value) => code === 'OZON_EXECUTION_INTERRUPTED' &&
    isRecord(value) &&
    hasExactOwnKeys(value, ['phase', 'createOutcome']) &&
    ((isOneOf(['pre_create', 'create_dispatched'], value.phase) && value.createOutcome === 'not_started') ||
        (value.phase === 'create_settled' && value.createOutcome === 'confirmed') ||
        (isOneOf(['polling', 'downloading', 'streaming'], value.phase) && isOneOf(['not_started', 'confirmed'], value.createOutcome)));
