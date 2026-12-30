import { OZON_LEASE_DEFECT, OZON_PACKAGE_FAMILIES } from '../../domain/constants/errors.const.mjs';
import { classifyOzonAuthorizationFailure, ozonExtensionOutdatedError, ozonPackageCapabilityFailure, } from '../../domain/converters/errors.converter.mjs';
import { ToolExecutionError } from '../../../shared/coded-error.mjs';
import { isRecord } from '../../../shared/values.mjs';
import { JOB_BY_ID_CAPABILITY } from '../../../transport/extension/browser-job-reference.mjs';
import { EXTENSION_UPDATE_URL } from '../../../transport/extension/wire.mjs';
const PACKAGE_JOB_TYPES = {
    promotion: 'ozon_seller_promotion_reports',
    bestsellers: 'ozon_seller_bestsellers_report',
    analytics: 'ozon_seller_analytics_report',
    positions: 'ozon_search_positions',
    trends: 'ozon_seller_category_trends',
};
const ozonBusyError = () => new ToolExecutionError('OZON_ADMISSION_CAPACITY_EXHAUSTED', 'Another Ozon operation is already active. Wait for it to finish before retrying this job_id.', 'local', false);
// Scope revocation occurs before the release route's acknowledgement can suspend, so callers can safely
// deliver a terminal result without letting an extension round trip delay it.
export const releaseAuthorizationInBackground = (lease, context) => {
    if (!lease)
        return;
    const reportFailure = (releaseError) => {
        let message;
        try {
            message = isRecord(releaseError) && typeof releaseError.message === 'string' ? releaseError.message : String(releaseError);
        }
        catch {
            message = 'unknown release failure';
        }
        console.error(`[McpDispatcher] Failed to release browser-job authorization ${context}:`, message);
    };
    try {
        Promise.resolve(lease.release()).catch(reportFailure);
    }
    catch (releaseError) {
        reportFailure(releaseError);
    }
};
/**
 * Shared pre-authorization coordination for signed Ozon tools:
 * storage preflight -> capability check -> synchronous Ozon slot acquire -> authorize(reference) -> hold.bind(scopeId).
 */
export const createAuthorize = ({ authorization, getBridgeStatus, slot, }) => {
    const currentOzonStatus = () => {
        try {
            return getBridgeStatus();
        }
        catch {
            return undefined;
        }
    };
    const jobByIdMissing = (status) => {
        if (!isRecord(status) || status.extensionConnected !== true || status.jobByIdSupported !== false)
            return undefined;
        return new ToolExecutionError('EXTENSION_UPDATE_REQUIRED', `The connected e-Comet extension does not announce ${JOB_BY_ID_CAPABILITY}. Update the e-Comet extension at ${EXTENSION_UPDATE_URL} and retry with the same valid job_id.`, 'extension', false);
    };
    const ozonExtensionOutdated = (status) => {
        if (!isRecord(status) || status.extensionConnected !== true || status.ozonSellerPromotionReportSupported !== false)
            return undefined;
        return ozonExtensionOutdatedError(status.extensionVersion);
    };
    const acquireHold = () => {
        const hold = slot.tryAcquire();
        if (!hold)
            throw ozonBusyError();
        return hold;
    };
    const authorizeWithHold = async (reference, checkCapability, beforeWait = () => undefined, family) => {
        beforeWait();
        const initialStatus = currentOzonStatus();
        const initialMissing = jobByIdMissing(initialStatus) ?? checkCapability(initialStatus);
        if (initialMissing)
            throw initialMissing;
        const unavailable = await authorization.connect();
        if (unavailable)
            throw unavailable;
        const readyStatus = currentOzonStatus();
        const readyMissing = jobByIdMissing(readyStatus) ?? checkCapability(readyStatus);
        if (readyMissing)
            throw readyMissing;
        const hold = acquireHold();
        let lease;
        try {
            lease = await authorization.authorize(reference);
            if (!lease || typeof lease.scopeId !== 'string') {
                releaseAuthorizationInBackground(lease, `after an invalid ${reference.expectedJobType} authorization`);
                const label = family ? OZON_PACKAGE_FAMILIES[family].name : 'Ozon promotion';
                throw new ToolExecutionError('BROWSER_JOB_LEASE_INVALID', `The extension returned an invalid ${label} authorization. ${OZON_LEASE_DEFECT}`, 'local', false);
            }
            hold.bind(lease.scopeId);
            return { lease, hold };
        }
        catch (error) {
            releaseAuthorizationInBackground(lease, `after failed ${reference.expectedJobType} authorization`);
            hold.release();
            if (error instanceof ToolExecutionError)
                throw error;
            throw classifyOzonAuthorizationFailure(error, currentOzonStatus(), family);
        }
    };
    const authorizeOzonPromotion = (jobId, beforeWait = () => undefined) => authorizeWithHold({ jobId, expectedJobType: 'ozon_seller_promotion_report' }, ozonExtensionOutdated, beforeWait);
    const authorizeOzonPackage = (family, jobId, beforeWait = () => undefined) => authorizeWithHold({ jobId, expectedJobType: PACKAGE_JOB_TYPES[family] }, (status) => ozonPackageCapabilityFailure(family, status), beforeWait, family);
    return { currentOzonStatus, ozonExtensionOutdated, authorizeOzonPromotion, authorizeOzonPackage };
};
