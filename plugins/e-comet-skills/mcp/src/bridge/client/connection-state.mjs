import { isUnknownArray } from '../../shared/values.mjs';
// The one extension session this process holds through a broker, and what the extension announced in it.
export class ConnectionState {
    #now;
    extensionSession = null;
    extensionReady = false;
    extensionBrowserJobReady = false;
    extensionJobByIdReady = false;
    extensionWbFetchReady = false;
    extensionWbFiltersByQueryReady = false;
    extensionSellerReviewsReady = false;
    extensionOzonPromotionReady = false;
    extensionOzonPromotionPackageReady = false;
    extensionOzonAnalyticsReady = false;
    extensionOzonBestsellersReady = false;
    extensionOzonSearchPositionsReady = false;
    extensionOzonTrendsReady = false;
    extensionSellerCardComparisonReady = false;
    extensionSellerListOrgsReady = false;
    extensionDiagnosticSnapshotReady = false;
    extensionDiagnosticSnapshotV2Ready = false;
    extensionProfileRecoveryReady = false;
    extensionCapabilities = [];
    extensionLastConnectedAtMs = null;
    extensionLastDisconnectedAtMs = null;
    extensionVersion = undefined;
    browserContext = { state: 'unknown' };
    constructor({ now = Date.now } = {}) {
        this.#now = now;
    }
    // Returns the session this one replaced, for the caller to close.
    connectExtension(session, options) {
        const previous = this.extensionSession;
        if (previous !== session)
            this.browserContext = { state: 'unknown' };
        this.extensionSession = session;
        this.extensionReady = true;
        this.extensionBrowserJobReady = options.browserJobSupported === true;
        this.extensionJobByIdReady = options.jobByIdSupported === true;
        this.extensionWbFetchReady = options.wbFetchSupported === true;
        this.extensionWbFiltersByQueryReady = options.wbFiltersByQuerySupported === true;
        this.extensionSellerReviewsReady = options.sellerReviewsSupported === true;
        this.extensionOzonPromotionReady = options.ozonSellerPromotionReportSupported === true;
        this.extensionOzonPromotionPackageReady = options.ozonSellerPromotionReportsSupported === true;
        this.extensionOzonAnalyticsReady = options.ozonSellerAnalyticsReportSupported === true;
        this.extensionOzonBestsellersReady = options.ozonSellerBestsellersReportSupported === true;
        this.extensionOzonSearchPositionsReady = options.ozonSearchPositionsSupported === true;
        this.extensionOzonTrendsReady = options.ozonSellerCategoryTrendsSupported === true;
        this.extensionSellerCardComparisonReady = options.sellerCardComparisonSupported === true;
        this.extensionSellerListOrgsReady = options.sellerListOrgsSupported === true;
        this.extensionDiagnosticSnapshotReady = options.diagnosticSnapshotSupported === true;
        this.extensionDiagnosticSnapshotV2Ready = options.diagnosticSnapshotV2Supported === true;
        this.extensionProfileRecoveryReady = this.extensionDiagnosticSnapshotV2Ready && options.profileRecoverySupported === true;
        const rawCapabilities = options.capabilities;
        this.extensionCapabilities = isUnknownArray(rawCapabilities)
            ? rawCapabilities.filter((item) => typeof item === 'string')
            : [];
        this.extensionVersion = options.version;
        this.extensionLastConnectedAtMs = this.#now();
        return previous && previous !== session ? previous : null;
    }
    disconnectExtension(session) {
        if (this.extensionSession !== session)
            return false;
        this.extensionSession = null;
        this.extensionReady = false;
        this.extensionBrowserJobReady = false;
        this.extensionJobByIdReady = false;
        this.extensionWbFetchReady = false;
        this.extensionWbFiltersByQueryReady = false;
        this.extensionSellerReviewsReady = false;
        this.extensionOzonPromotionReady = false;
        this.extensionOzonPromotionPackageReady = false;
        this.extensionOzonAnalyticsReady = false;
        this.extensionOzonBestsellersReady = false;
        this.extensionOzonSearchPositionsReady = false;
        this.extensionOzonTrendsReady = false;
        this.extensionSellerCardComparisonReady = false;
        this.extensionSellerListOrgsReady = false;
        this.extensionDiagnosticSnapshotReady = false;
        this.extensionDiagnosticSnapshotV2Ready = false;
        this.extensionProfileRecoveryReady = false;
        this.extensionCapabilities = [];
        this.extensionLastDisconnectedAtMs = this.#now();
        this.browserContext = { state: 'unknown' };
        return true;
    }
    updateBrowserContext(session, context) {
        if (session !== this.extensionSession)
            return false;
        const previous = this.browserContext;
        if (previous.state === 'known' &&
            previous.wbTabConnected === context.wbTabConnected &&
            previous.sellerTabConnected === context.sellerTabConnected)
            return false;
        this.browserContext = { state: 'known', ...context, changedAt: new Date(this.#now()).toISOString() };
        return true;
    }
}
