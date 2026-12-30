// A clarification is limited to five paths for one unresolved selection.
export const MAX_OZON_CATEGORY_CANDIDATES = 5;
export const MAX_OZON_REPORT_PACKAGE_ITEMS = 50;
// Signed history covers the last 730 complete Moscow dates. Seller provides daily values for up to 28 at a time.
export const MAX_OZON_TRENDS_INCLUSIVE_DAYS = 730;
export const MAX_OZON_TRENDS_WINDOW_DAYS = 28;
export const MAX_OZON_TRENDS_ITEMS = Math.ceil(MAX_OZON_TRENDS_INCLUSIVE_DAYS / MAX_OZON_TRENDS_WINDOW_DAYS);
export const MAX_OZON_TRENDS_PATH_LENGTH = 2048;
export const OZON_PACKAGE_STOP_REASONS = [
    'authorization_unavailable',
    'capability_unavailable',
    'seller_context_unavailable',
    'capacity_unavailable',
    'deadline_exceeded',
    'rate_limited',
    'cancelled',
    'artifact_unavailable',
    'systemic_failure_breaker',
    'execution_interrupted',
];
// Positions add their two preflight stops; kept here, beside the shared list, so the schema needs no job module.
export const OZON_SEARCH_POSITIONS_STOP_REASONS = [...OZON_PACKAGE_STOP_REASONS, 'region_unavailable', 'sku_limit_exceeded'];
// Queries are package items, so the shared package cap (50) bounds them as well.
export const MAX_OZON_SEARCH_POSITIONS_SKUS = 10;
export const MAX_OZON_SEARCH_POSITIONS_TEXT_LENGTH = 128;
export const OZON_SEARCH_POSITIONS_DEFAULT_REGION = 'Москва';
export const OZON_SEARCH_POSITIONS_PLATFORMS = ['ozon', 'select'];
// One Ozon operation's lifecycle: a promotion report, and one item of a package, finishes within it.
export const OZON_PROMOTION_OPERATION_MAX_MS = 8 * 60 * 1000;
export const MAX_MARKET_WORKBOOK_BYTES = 2 * 1024 * 1024;
export const MARKET_HANDOFF_TTL_MS = 10 * 60_000;
export const MAX_MARKET_HANDOFFS = 8;
