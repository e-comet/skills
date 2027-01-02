import { resourceLinkResult } from '../mcp-protocol/results/serialize.mjs';
import { validateAuthorizedJobLimits as validateOzonJobLimits } from '../ozon-seller/application/job-limits.mjs';
import { createMarketTransfer } from '../ozon-seller/application/market.mjs';
import { createAuthorize } from '../ozon-seller/in/mcp/authorize.mjs';
import { createMarketTool } from '../ozon-seller/in/mcp/market.tool.mjs';
import { createPackageTool } from '../ozon-seller/in/mcp/package.tool.mjs';
import { createPromotionReportTool } from '../ozon-seller/in/mcp/promotion-report.tool.mjs';
import { createSearchPositionsTool } from '../ozon-seller/in/mcp/search-positions.tool.mjs';
import { createTrendsTool, projectTrendsReceipt } from '../ozon-seller/in/mcp/trends.tool.mjs';
import { createArtifacts } from '../ozon-seller/out/artifacts/xlsx.mjs';
import { createAuthorization } from '../ozon-seller/out/extension/authorization.mjs';
import { createOzonSlot } from '../ozon-seller/out/extension/operation-slot.mjs';
import { marketTransfer as desktopMarketTransfer } from '../ozon-seller/out/market/transfer.mjs';
import { isRecord } from '../shared/values.mjs';
import { validateAuthorizedJobLimits as validateBuyerJobLimits } from '../wb-client/application/job-limits.mjs';
import { BUYER_JOB_TYPES } from '../wb-client/domain/constants/descriptors.const.mjs';
import { validateCardComparisonGrant } from '../wb-seller/application/card-comparison-job-limits.mjs';
import { validateListOrgsGrant } from '../wb-seller/application/list-orgs-job-limits.mjs';
import { validateAuthorizedJobLimits as validateSellerJobLimits } from '../wb-seller/application/job-limits.mjs';
import { validatePromotionProductsJobLimits } from '../wb-seller/application/promotion-job-limits.mjs';
// The buyer, filters and seller descriptor checks an Ozon job reads for a foreign signed job (ozon-seller's foreign-jobs
// port): each context checks its own job types.
export const foreignJobs = {
    validate: (authorization) => {
        const jobType = isRecord(authorization) ? authorization.jobType : undefined;
        if (BUYER_JOB_TYPES.has(jobType)) {
            validateBuyerJobLimits(authorization);
            return true;
        }
        if (jobType === 'seller_reviews') {
            validateSellerJobLimits(authorization);
            return true;
        }
        if (jobType === 'seller_card_comparison') {
            validateCardComparisonGrant(authorization);
            return true;
        }
        if (jobType === 'seller_list_orgs') {
            validateListOrgsGrant(authorization);
            return true;
        }
        if (jobType === 'seller_promotion_products') {
            validatePromotionProductsJobLimits(authorization);
            return true;
        }
        return false;
    },
};
// The descriptor check of every signed job type, as an Ozon job runs it.
// Parse boundary: the signed grant, read field by field.
export const validateAuthorizedJobLimits = (authorization) => validateOzonJobLimits(authorization, foreignJobs);
/**
 * The ozon-seller tools' handlers the MCP root registers: `registry` is the dispatcher's (answer with its receipt, a
 * failure carrying a downloaded update), `options` the root's collaborators: the bridge status, the broker connect, the
 * authorization request, the Ozon promotion and package state machines over the root's request broker, the artifact
 * root and the host's report copy folder. Tests replace the workbook writer, the result rendering and the clock.
 */
export const ozonSellerTools = (registry, { getBridgeStatus, ensureBroker, requestBrowserJobAuthorization, ozonPromotion, ozonPackage, ozonSlot = createOzonSlot({ current: null }), artifactStorageTarget = undefined, createOzonArtifactWriter = undefined, renderOzonResult = resourceLinkResult, reportOutputDirectory = undefined, now = Date.now, marketTransfer = desktopMarketTransfer, }) => {
    const authorization = createAuthorization({ ensureBroker, requestBrowserJobAuthorization });
    const authorize = createAuthorize({ authorization, getBridgeStatus, slot: ozonSlot });
    const market = createMarketTransfer(marketTransfer);
    const artifacts = createArtifacts({
        ...(artifactStorageTarget === undefined ? {} : { storageTarget: artifactStorageTarget }),
        ...(createOzonArtifactWriter === undefined ? {} : { createArtifactWriter: createOzonArtifactWriter }),
    });
    const shared = {
        authorize,
        artifacts,
        withDownloadedUpdate: registry.withDownloadedUpdate,
        renderOzonResult,
        reportOutputDirectory,
        now,
        foreignJobs,
        rememberArtifact: market.rememberArtifact,
    };
    return [
        [
            'ozon_seller_promotion_report',
            createPromotionReportTool({ ...shared, answer: registry.answer('ozon_seller_promotion_report'), authorization, ozonPromotion }),
        ],
        [
            'ozon_seller_promotion_reports',
            createPackageTool({ ...shared, family: 'promotion', answer: registry.answer('ozon_seller_promotion_reports'), ozonPackage }),
        ],
        [
            'ozon_seller_analytics_report',
            createPackageTool({ ...shared, family: 'analytics', answer: registry.answer('ozon_seller_analytics_report'), ozonPackage }),
        ],
        [
            'ozon_seller_bestsellers_report',
            createPackageTool({ ...shared, family: 'bestsellers', answer: registry.answer('ozon_seller_bestsellers_report'), ozonPackage }),
        ],
        ['ozon_search_positions', createSearchPositionsTool({ ...shared, answer: registry.answer('ozon_search_positions'), ozonPackage })],
        [
            'ozon_seller_category_trends',
            createTrendsTool({
                ...shared,
                answer: registry.answer('ozon_seller_category_trends', projectTrendsReceipt),
                ozonPackage,
            }),
        ],
        ['ozon_market_workbook', createMarketTool(registry, market.execute)],
    ];
};
