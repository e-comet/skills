import { hasExactOwnKeys, isRecord as isPlainRecord } from '../../shared/values.mjs';
export const JOB_BY_ID_CAPABILITY = 'browser_job_by_id@1';
export const JOB_ID_PATTERN = '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$';
const JOB_ID_REGEX = new RegExp(JOB_ID_PATTERN);
export const SIGNED_JOB_TYPES = [
    'product_card',
    'search_by_query',
    'check_by_query',
    'filters_by_query',
    'recommendations_by_product',
    'seller_reviews',
    'seller_card_comparison',
    'seller_list_orgs',
    'seller_promotion_products',
    'ozon_seller_promotion_report',
    'ozon_seller_promotion_reports',
    'ozon_seller_analytics_report',
    'ozon_seller_bestsellers_report',
    'ozon_search_positions',
    'ozon_seller_category_trends',
];
export const SIGNED_LOCAL_TOOLS = new Set(SIGNED_JOB_TYPES.map((jobType) => (jobType.startsWith('ozon_') ? jobType : `wb_${jobType}`)));
export const isJobId = (value) => typeof value === 'string' && value.length === 36 && JOB_ID_REGEX.test(value);
export const isSignedJobType = (value) => typeof value === 'string' && SIGNED_JOB_TYPES.includes(value);
// Parse boundary: `value` comes from the client/broker boundary and is narrowed here.
export function parseJobReference(value) {
    if (!isPlainRecord(value) || Object.getPrototypeOf(value) !== Object.prototype || !hasExactOwnKeys(value, ['jobId', 'expectedJobType']))
        return null;
    const type = SIGNED_JOB_TYPES.find((item) => item === value.expectedJobType);
    return type && isJobId(value.jobId) ? { jobId: value.jobId, expectedJobType: type } : null;
}
