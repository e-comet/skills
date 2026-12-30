import { MAX_OZON_TRENDS_INCLUSIVE_DAYS, MAX_OZON_TRENDS_PATH_LENGTH, MAX_OZON_TRENDS_WINDOW_DAYS, } from '../constants/limits.const.mjs';
import { moscowDateAt } from './analytics.policy.mjs';
import { hasExactOwnKeys, isBoundedText, isCanonicalIsoDay, isOneOf, isPositiveSafeInteger, isRecord, isUnknownArray, } from '../../../shared/values.mjs';
import { MAX_BROWSER_JOB_TEXT_LENGTH } from '../../../transport/mcp/limits.mjs';
const DAY = 86_400_000;
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
const length = (from, to) => (Date.parse(to) - Date.parse(from)) / DAY + 1;
const shift = (day, n) => iso(Date.parse(day) + n * DAY);
const isTrendBinding = (v) => typeof v === 'string' && /^[a-f0-9]{64}$/.test(v);
const text = (v, max) => isBoundedText(v, max) && v === v.trim() && !/\p{Cc}/u.test(v);
// The signed issue date in Moscow fixes the window, even if execution crosses midnight.
const validWindow = (from, to, issuedAt) => {
    if (!isPositiveSafeInteger(issuedAt))
        return false;
    const issuedOn = moscowDateAt(issuedAt);
    return issuedOn !== undefined && from >= shift(issuedOn, -MAX_OZON_TRENDS_INCLUSIVE_DAYS) && to < issuedOn;
};
// Read the most recent dates first. A stop leaves one unread range at the beginning of the requested period.
export const allTrendItems = ({ dateFrom, dateTo }) => {
    const n = length(dateFrom, dateTo);
    if (!Number.isInteger(n) || n < 1 || n > MAX_OZON_TRENDS_INCLUSIVE_DAYS)
        throw new TypeError('Invalid Ozon trends range');
    const items = [];
    for (let remaining = n; remaining > 0; remaining -= MAX_OZON_TRENDS_WINDOW_DAYS) {
        items.push({
            kind: 'days',
            dateFrom: shift(dateFrom, Math.max(0, remaining - MAX_OZON_TRENDS_WINDOW_DAYS)),
            dateTo: shift(dateFrom, remaining - 1),
        });
    }
    return items;
};
// Parse boundary: the worker grant carries issuedAt. The broker rechecks shape and exact dates after
// the grant's calendar has already been checked by both the worker and the application.
export const parseTrendJob = (job, issuedAt) => {
    if (!isRecord(job))
        throw new TypeError('Invalid Ozon trends descriptor');
    const { type, jobId, category, dateFrom, dateTo } = job;
    if (!hasExactOwnKeys(job, ['jobId', 'type', 'category', 'dateFrom', 'dateTo']) ||
        type !== 'ozon-seller-category-trends' ||
        !isBoundedText(jobId, MAX_BROWSER_JOB_TEXT_LENGTH) ||
        !text(category, MAX_BROWSER_JOB_TEXT_LENGTH) ||
        !isCanonicalIsoDay(dateFrom) ||
        !isCanonicalIsoDay(dateTo) ||
        dateFrom > dateTo ||
        length(dateFrom, dateTo) > MAX_OZON_TRENDS_INCLUSIVE_DAYS ||
        (issuedAt !== undefined && !validWindow(dateFrom, dateTo, issuedAt)))
        throw new TypeError('Invalid Ozon trends descriptor');
    return { type, jobId, category, dateFrom, dateTo };
};
const amount = (n) => n === null || (typeof n === 'number' && Number.isFinite(n) && n >= 0 && Number.isSafeInteger(Math.round(n * 100)));
export const isTrendItem = (item) => {
    if (!isRecord(item) ||
        !hasExactOwnKeys(item, ['kind', 'dateFrom', 'dateTo']) ||
        !isCanonicalIsoDay(item.dateFrom) ||
        !isCanonicalIsoDay(item.dateTo))
        return false;
    const n = length(item.dateFrom, item.dateTo);
    return item.kind === 'days' && n >= 1 && n <= MAX_OZON_TRENDS_WINDOW_DAYS;
};
export const sameTrendItem = (a, b) => a.kind === b.kind && a.dateFrom === b.dateFrom && a.dateTo === b.dateTo;
// The first unread item locates the stop. It does not prove a request reached Ozon.
export const trendStopReason = (value) => {
    if (!isRecord(value) || value.jobType !== 'ozon_seller_category_trends' || !isRecord(value.error))
        return;
    const { status, dateFrom, dateTo, unread } = value;
    if (status !== 'partial' && (status !== 'failed' || !isOneOf(['execution', 'rate_limit', 'cancelled', 'deadline'], value.error.stage)))
        return;
    if (!isRecord(unread) || !hasExactOwnKeys(unread, ['dateFrom', 'dateTo']) || unread.dateFrom !== dateFrom)
        return;
    if (!isCanonicalIsoDay(dateFrom) || !isCanonicalIsoDay(dateTo))
        return;
    const days = length(dateFrom, dateTo);
    if (days < 1 || days > MAX_OZON_TRENDS_INCLUSIVE_DAYS)
        return;
    const offset = allTrendItems({ dateFrom, dateTo }).findIndex((item) => item.dateTo === unread.dateTo);
    if (offset < 0 || (status === 'partial' ? offset === 0 : offset !== 0))
        return;
    return `trends_item_${offset + 1}`;
};
// Parse boundary: validate the entire received block before using any of its days.
export const isTrendBlock = (v, expected) => {
    if (!isRecord(v) ||
        !hasExactOwnKeys(v, ['item', 'binding', 'path', 'points']) ||
        !text(v.path, MAX_OZON_TRENDS_PATH_LENGTH) ||
        !isTrendBinding(v.binding) ||
        !isUnknownArray(v.points))
        return false;
    const { item, points } = v;
    if (!isTrendItem(item) || (expected && !sameTrendItem(item, expected)))
        return false;
    if (points.length !== length(item.dateFrom, item.dateTo))
        return false;
    for (let i = 0; i < points.length; i++) {
        const point = points[i];
        if (!isRecord(point) ||
            !hasExactOwnKeys(point, ['date', 'market', 'seller']) ||
            point.date !== shift(item.dateFrom, i) ||
            !amount(point.market) ||
            !amount(point.seller))
            return false;
    }
    return true;
};
