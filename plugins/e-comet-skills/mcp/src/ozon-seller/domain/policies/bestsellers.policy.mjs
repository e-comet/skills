import { MAX_OZON_CATEGORY_CANDIDATES } from '../constants/limits.const.mjs';
import { hasExactOwnKeys, isPositiveSafeInteger, isRecord } from '../../../shared/values.mjs';
import { MAX_BROWSER_JOB_TEXT_LENGTH } from '../../../transport/mcp/limits.mjs';
// Parse boundary: omission and [] both request Ozon’s company preselection. The signed job carries the ordered list.
export const parseBestsellerCategories = (value) => {
    if (!Array.isArray(value))
        throw new TypeError('Expected Ozon categories.');
    const categories = new Set();
    for (const name of value) {
        if (typeof name !== 'string' || name.trim() !== name || !name || name.length > MAX_BROWSER_JOB_TEXT_LENGTH || categories.has(name))
            throw new TypeError('Expected unique nonblank Ozon category names.');
        categories.add(name);
    }
    return [...categories];
};
// Parse boundary: a choice returned before create. Never forward the source tree or IDs.
export const categorySuggestions = (code, value) => {
    if (code !== 'PREFLIGHT_FAILED' || !isRecord(value) || !hasExactOwnKeys(value, ['categoryNumber', 'match', 'candidates']))
        return undefined;
    const { categoryNumber, match, candidates } = value;
    if (!isPositiveSafeInteger(categoryNumber) ||
        (match !== 'missing' && match !== 'ambiguous') ||
        !Array.isArray(candidates) ||
        candidates.length < 1 ||
        candidates.length > MAX_OZON_CATEGORY_CANDIDATES)
        return undefined;
    try {
        const paths = parseBestsellerCategories(candidates);
        if (paths.some((path) => /[\p{Cc}]/u.test(path)))
            return undefined;
        return { categoryNumber, match, candidates: paths };
    }
    catch {
        return undefined;
    }
};
