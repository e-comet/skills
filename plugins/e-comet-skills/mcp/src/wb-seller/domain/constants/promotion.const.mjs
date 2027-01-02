// The reasons a promotion's own state skips it with: the cabinet page's rule, as the extension's detail answer names it.
export const PROMOTION_SKIP_REASONS = ['announced', 'ended', 'not_available', 'no_products', 'unsupported_state'];
// What the promotions a stopped job did not reach are skipped with.
export const PROMOTION_UNREACHED_REASONS = ['rate_limited', 'deadline', 'stopped'];
// Why a promotion job stopped before its last promotion.
export const PROMOTION_STOP_REASONS = ['rate_limited', 'deadline', 'consecutive_failures', 'entity_changed'];
