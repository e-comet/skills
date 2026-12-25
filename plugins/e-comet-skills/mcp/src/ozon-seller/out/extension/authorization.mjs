import { bridgeCauseError } from '../../../bridge/cause.mjs';
import { isPositiveSafeInteger, isRecord } from '../../../shared/values.mjs';
// Only the extension verifies the JWT signature and projects account_id onto the grant for bestsellers.
const verifiedBestsellersAccount = (grant) => {
    if (!isRecord(grant) || grant.jobType !== 'ozon_seller_bestsellers_report')
        return undefined;
    return isPositiveSafeInteger(grant.account_id) ? grant.account_id : undefined;
};
/**
 * A signed Ozon job's authorization in its two steps, since the tools check the extension's capabilities between them:
 * the bridge must have a broker, and without one this answers the cause; then the extension authorizes the reference
 * by job_id.
 */
export const createAuthorization = ({ ensureBroker, requestBrowserJobAuthorization, }) => ({
    connect: async () => {
        const route = await ensureBroker();
        return route.ok ? undefined : bridgeCauseError(route);
    },
    authorize: async (reference) => {
        const lease = await requestBrowserJobAuthorization(reference);
        if (!lease)
            return undefined;
        const accountId = verifiedBestsellersAccount(lease.authorization);
        return accountId === undefined ? lease : { ...lease, verifiedAccountId: accountId };
    },
});
