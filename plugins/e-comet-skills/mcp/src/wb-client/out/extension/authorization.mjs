import { bridgeCauseError } from '../../../bridge/cause.mjs';
/**
 * A signed job's lease: the bridge must have a broker, whose absence is its cause, and the extension authorizes the
 * reference by job_id.
 */
export const createAuthorization = ({ ensureBroker, requestBrowserJobAuthorization, }) => ({
    authorize: async (reference) => {
        const route = await ensureBroker();
        if (!route.ok)
            throw bridgeCauseError(route);
        return requestBrowserJobAuthorization(reference);
    },
});
