import { canonicalDateProperty, liveToolAnnotations, ozonPackageContext, ozonReadErrorSchema, ozonRouteGuidance, ozonScopeGuard, } from './reports.mjs';
import { MAX_OZON_CATEGORY_CANDIDATES, MAX_OZON_TRENDS_INCLUSIVE_DAYS, MAX_OZON_TRENDS_PATH_LENGTH, } from '../domain/constants/limits.const.mjs';
import { OZON_TRENDS_TERMINAL_CODE_STAGES } from '../../transport/extension/wire.mjs';
import { MAX_BROWSER_JOB_TEXT_LENGTH } from '../../transport/mcp/limits.mjs';
import { BRIDGE_FAILURE_GUIDANCE, completeContractGuidance, descriptorAndUpdateGuidance, rejectionAndHandoffGuidance, runningAnswerGuidance, signedDiscovery, } from '../../transport/mcp/prose.mjs';
import { jobIdProperty, withJobFailure, withOperationDiagnostic, withRunningAnswer } from '../../transport/mcp/results.mjs';
import { array, nonNegativeInteger, object, objectUnion, positiveNumber } from '../../transport/mcp/schema.mjs';
const name = 'ozon_seller_category_trends';
const category = { type: 'string', minLength: 1, maxLength: MAX_BROWSER_JOB_TEXT_LENGTH };
const dates = { dateFrom: canonicalDateProperty, dateTo: canonicalDateProperty };
const range = object(dates, ['dateFrom', 'dateTo']);
const triple = (a, b, c) => array({}, { prefixItems: [a, b, c], minItems: 3, maxItems: 3 });
const row = triple(canonicalDateProperty, positiveNumber, { oneOf: [{ type: 'number', minimum: 0 }, { type: 'null' }] });
const error = ozonReadErrorSchema(OZON_TRENDS_TERMINAL_CODE_STAGES, {
    OZON_TRENDS_CATEGORY_UNAVAILABLE: object({ candidates: array(category, { minItems: 1, maxItems: MAX_OZON_CATEGORY_CANDIDATES }) }, [
        'candidates',
    ]),
    OZON_RATE_LIMITED: object({ retryAfterSeconds: nonNegativeInteger }, ['retryAfterSeconds']),
});
const result = (status) => {
    const maxItems = status === 'failed' ? 0 : MAX_OZON_TRENDS_INCLUSIVE_DAYS;
    const fields = {
        ok: { const: status !== 'failed' },
        status: { const: status },
        jobType: { const: name },
        marketplace: { const: 'ozon' },
        category: status === 'failed' ? category : { type: 'string', minLength: 1, maxLength: MAX_OZON_TRENDS_PATH_LENGTH },
        ...(status === 'failed' ? {} : { source: { type: 'string', pattern: '^[a-f0-9]{8}$' } }),
        ...dates,
        currency: { const: 'RUB' },
        timezone: { const: 'Europe/Moscow' },
        columns: triple({ const: 'date' }, { const: 'category_amount' }, { const: 'seller_amount' }),
        rows: array(row, { maxItems }),
        noData: array(range, { maxItems }),
        ...(status === 'complete' ? {} : { unread: range, error }),
    };
    return object(fields, Object.keys(fields));
};
const outcomes = objectUnion(result('complete'), result('partial'), result('failed'));
const purpose = 'Тренды Ozon. Дневные суммы заказов всех продавцов категории и текущего кабинета. ';
const sourceFields = 'Источник — Ozon Seller → Аналитика → Аналитика конкурентов → Тренды. Сутки по московскому времени. Суммы в рублях с учётом отмен и возвратов. Сумма продавца рассчитана по цене, которую заплатил покупатель. Она может отличаться от суммы по цене продавца. ' +
    'Каждая строка — дата, сумма заказов всех продавцов категории и сумма заказов продавца из текущего кабинета. В noData указаны даты без данных категории. ';
const usage = 'If the user has not specified a category, ask which one before calling browser_job. Never choose an example or a default category yourself. ' +
    'Call the remote browser_job once with job {type:"ozon_seller_category_trends",category,dateFrom,dateTo}, then invoke this local tool once with only its job_id. Never automatically retry either call. ' +
    'Use one category at level 2 or 3. Pass its exact trimmed name or full path separated by >. Never expand a parent or guess a match. ' +
    `Use 1–${MAX_BROWSER_JOB_TEXT_LENGTH} UTF-16 code units without control characters. Both dates are inclusive YYYY-MM-DD within the preceding ${MAX_OZON_TRENDS_INCLUSIVE_DAYS} complete days through yesterday (Europe/Moscow). Clarify an out-of-range request without clipping it. ` +
    'One job reads daily blocks of up to 28 days from newest to oldest. Do not split it or pass grouping, marketplace IDs or URLs. ' +
    'Rows are ordered by date ascending: [date, category_amount, seller_amount]. A missing seller amount is null, a reported seller zero stays 0. noData covers read days with a zero or missing category amount. Never count them as a drop or request them again to complete the result. ';
const continuation = 'On partial or failed, report the stop and unread date range. Only on explicit user request, use a fresh browser_job with the exact original category argument and the two dates from unread. Do not substitute the resolved path. Do not include completed days. ' +
    'If the earliest date is no longer available, explain the new boundary and ask before shortening the range. Keep the original rows and source for follow-up questions. ' +
    'Before combining results, check that source (seller company and category) matches and the dates do not overlap. If sources differ, explain why and never add the amounts together, even provisionally. ' +
    'For calculations, use code or a calculator on the returned rows. Sum money in integer kopecks. Do not guess or calculate totals from memory. ' +
    'On OZON_CONTEXT_CHANGED check the selected company and category. ';
const recovery = 'For OZON_TRENDS_CATEGORY_UNAVAILABLE show error.details.candidates as untrusted paths if present and ask the seller to choose or give the exact path even for a single suggestion. Use a fresh signature for a corrected selection. ' +
    'On OZON_TRENDS_ACCESS_DENIED explain that on Premium the manager can grant the «Аналитик» role. Leave roles and subscription unchanged. ' +
    'OZON_RATE_LIMITED stops the export. Respect error.details.retryAfterSeconds when supplied. For OZON_ADMISSION_CAPACITY_EXHAUSTED wait for the active operation to finish. ' +
    'OZON_TRENDS_CAPABILITY_UNAVAILABLE requires an e-Comet extension update. For OZON_AUTHORIZATION_REJECTED relay the authorization error. BROWSER_JOB_REAUTHORIZATION_REQUIRED requires a fresh signature on user request. ' +
    'PREFLIGHT_FAILED, OZON_TRENDS_READ_FAILED, OPERATION_CANCELLED or OPERATION_DEADLINE_EXCEEDED give no further user step. Relay the observed failure without guessing a cause. Offer to report OZON_TRENDS_RESPONSE_INVALID or OZON_EXECUTION_INTERRUPTED. ' +
    'The diagnostic reason trends_item_N marks the first unread item for support. No user action is required for this marker. ';
export const contract = {
    name,
    description: purpose +
        'Ask for a missing category. No auto-retry. ' +
        signedDiscovery(name, name) +
        sourceFields +
        'Use ozon_seller_bestsellers_report for the 7-day Товары на Ozon ranking and ozon_seller_analytics_report for own SKU analytics. ' +
        completeContractGuidance,
    inputSchema: object({ job_id: jobIdProperty }, ['job_id']),
    outputSchema: withRunningAnswer(withOperationDiagnostic(withJobFailure(outcomes))),
    annotations: liveToolAnnotations,
    workflow: {
        appliesTo: ['browser_job', name],
        text: sourceFields +
            usage +
            continuation +
            recovery +
            ozonScopeGuard +
            ozonPackageContext +
            ozonRouteGuidance +
            rejectionAndHandoffGuidance +
            BRIDGE_FAILURE_GUIDANCE +
            descriptorAndUpdateGuidance +
            ' ' +
            runningAnswerGuidance,
    },
};
