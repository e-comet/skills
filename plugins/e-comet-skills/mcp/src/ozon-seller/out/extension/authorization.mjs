import { bridgeCauseError } from '../../../bridge/cause.mjs';
import { extractBrowserJobToken } from '../../../handoff/call-result.mjs';
import { isPositiveSafeInteger, isRecord } from '../../../shared/values.mjs';
// Only called with the exact token already accepted by the extension. An older issuer may omit this claim.
const verifiedBestsellersAccount = (token, grant) => {
    if (!isRecord(grant) || grant.jobType !== 'ozon_seller_bestsellers_report')
        return undefined;
    try {
        const claims = JSON.parse(Buffer.from(token.split('.')[1] ?? '', 'base64url').toString('utf8'));
        if (isRecord(claims) && claims.job_type === grant.jobType && isPositiveSafeInteger(claims.account_id)) {
            return claims.account_id;
        }
    }
    catch {
        // The account remains unknown. Upload would require a desktop confirmation.
    }
    return undefined;
};
/**
 * A signed Ozon job's authorization in its two steps, since the tools check the extension's capabilities between them:
 * the bridge must have a broker, and without one this answers the cause; then the extension authorizes the token the
 * trigger URL carries.
 */
export const createAuthorization = ({ ensureBroker, requestBrowserJobAuthorization, }) => ({
    connect: async () => {
        const route = await ensureBroker();
        return route.ok ? undefined : bridgeCauseError(route);
    },
    authorize: async (triggerUrl) => {
        const token = extractBrowserJobToken(triggerUrl);
        const lease = await requestBrowserJobAuthorization(token);
        if (!lease)
            return undefined;
        const accountId = verifiedBestsellersAccount(token, lease.authorization);
        return accountId === undefined ? lease : { ...lease, verifiedAccountId: accountId };
    },
});
