import { ToolExecutionError } from '../../shared/coded-error.mjs';
import { fieldOf, hasOnlyOwnKeys, isPositiveSafeInteger, isRecord, isUnknownArray } from '../../shared/values.mjs';
import { boundedText, brokenRule, invalidDescriptor, validSellerOrg } from './job-limits.mjs';
import { MAX_SELLER_PROMOTION_IDS } from '../domain/constants/limits.const.mjs';
const validPromotionIds = (ids) => isUnknownArray(ids) &&
    ids.length >= 1 &&
    ids.length <= MAX_SELLER_PROMOTION_IDS &&
    ids.every(isPositiveSafeInteger) &&
    new Set(ids).size === ids.length;
// The limits of a signed seller_promotion_products descriptor, answered as the checked grant; any other job type is not
// this tool's. Parse boundary: the grant as the extension sent it.
export const validatePromotionProductsJobLimits = (authorization) => {
    try {
        const job = fieldOf(authorization, 'job');
        const jobId = fieldOf(job, 'jobId');
        if (!isRecord(job) || !boundedText(jobId))
            throw brokenRule('descriptor', 'Browser job descriptor is invalid');
        const jobType = fieldOf(authorization, 'jobType');
        if (jobType !== 'seller_promotion_products' || job.type !== 'wb-seller-promotion-products') {
            throw brokenRule('job_type', `Unsupported browser_job type: ${String(jobType)}`);
        }
        if (!hasOnlyOwnKeys(job, ['type', 'jobId', 'org', 'promotionIds'])) {
            throw brokenRule('descriptor', 'Unexpected seller promotion job field');
        }
        const { org, promotionIds } = job;
        if (!validSellerOrg(org))
            throw brokenRule('descriptor', 'Browser seller organization is invalid');
        if (!validPromotionIds(promotionIds)) {
            throw brokenRule('promotion_ids', `Browser promotion job requires 1 to ${MAX_SELLER_PROMOTION_IDS} unique positive promotion ids`);
        }
        const expiresAt = fieldOf(authorization, 'expiresAt');
        return {
            jobType,
            ...(typeof expiresAt === 'number' && Number.isFinite(expiresAt) ? { expiresAt } : {}),
            job: { jobId, org, promotionIds },
        };
    }
    catch (error) {
        if (error instanceof ToolExecutionError)
            throw error;
        throw invalidDescriptor(error);
    }
};
