import { SELLER_PROMOTION_FILE_KINDS } from '../../transport/extension/wire.mjs';
import { BRIDGE_FAILURE_GUIDANCE, authorizationEndGuidance, completeContractGuidance, rejectionAndHandoffGuidance, runningAnswerGuidance, sellerCabinetRecoveryGuidance, signedDiscovery, } from '../../transport/mcp/prose.mjs';
import { fileDeliverySchema, toolErrorSchema, jobIdProperty, withJobFailure, withOperationDiagnostic, withRunningAnswer, } from '../../transport/mcp/results.mjs';
import { array, boolean, nonNegativeInteger, nullableNonNegativeInteger, object, objectUnion, positiveInteger, string, } from '../../transport/mcp/schema.mjs';
import { sellerArtifactSchema, sellerCopiesGuidance, sellerExportErrorSchema, sellerRecoveryGuidance, sellerSessionGuidance, } from './reviews.contract.mjs';
import { MAX_SELLER_PROMOTION_IDS } from '../domain/constants/limits.const.mjs';
import { PROMOTION_SKIP_REASONS, PROMOTION_STOP_REASONS, PROMOTION_UNREACHED_REASONS, } from '../domain/constants/promotion.const.mjs';
const promotionFileSchema = object({
    kind: { type: 'string', enum: [...SELLER_PROMOTION_FILE_KINDS] },
    status: { type: 'string', enum: ['complete', 'failed'] },
    artifact: sellerArtifactSchema,
    error: sellerExportErrorSchema,
}, ['kind', 'status']);
const promotionItemSchema = object({
    promotionId: positiveInteger,
    status: { type: 'string', enum: ['complete', 'failed', 'skipped'] },
    reason: { type: 'string', enum: [...PROMOTION_SKIP_REASONS, ...PROMOTION_UNREACHED_REASONS] },
    counts: object({
        inPromoActionTotal: nonNegativeInteger,
        notInPromoActionTotal: nonNegativeInteger,
        participating: nullableNonNegativeInteger,
        excluded: nullableNonNegativeInteger,
    }, ['inPromoActionTotal', 'notInPromoActionTotal', 'participating', 'excluded']),
    error: sellerExportErrorSchema,
    files: array(promotionFileSchema, { maxItems: 2 }),
}, ['promotionId', 'status', 'files']);
const promotionProductsSuccessSchema = object({
    fileDelivery: fileDeliverySchema,
    ok: boolean,
    status: { type: 'string', enum: ['complete', 'partial', 'failed'] },
    jobType: { const: 'seller_promotion_products' },
    jobId: string,
    org: object({ id: string, name: string }, [], false),
    stopReason: { type: 'string', enum: [...PROMOTION_STOP_REASONS] },
    exports: array(promotionItemSchema, { minItems: 1, maxItems: MAX_SELLER_PROMOTION_IDS }),
    // Present when the promotions themselves are described accurately but restoring the seller cabinet failed.
    releaseError: toolErrorSchema,
}, ['ok', 'status', 'jobType', 'jobId', 'exports']);
const preparationFailure = { ...toolErrorSchema, properties: { ...toolErrorSchema.properties, releaseError: toolErrorSchema } };
// Accepted residuals "A cabinet's calendar may lag by a day" and "Cowork repeating a
// device call is unobserved": docs/architecture/residuals/wildberries.md.
const promotionProductsContract = "Original WB seller-cabinet product XLSX for chosen WB promotions (акции), the cabinet's own files unchanged. " +
    'Use promotion_calendar. Match each promotion’s orgs[].org_id to the top-level orgs array by org_id and take that org’s wb_supplier_id. ' +
    'One job per org, in sequence. Always call remote browser_job with job {type:"seller_promotion_products",promotion_ids:[int,...],org:{"id":wb_supplier_id}}, even for the active company. Then call this tool once with its job_id before starting the next job. ' +
    'Never stockpile job_ids, send a URL/JWT, or expose secrets. ' +
    'Never infer authorization failure from status. ' +
    rejectionAndHandoffGuidance +
    'Repeat host tool search up to 3x for a missing tool; never repeat browser_job or this tool; explain confirmed errors. ' +
    `promotion_ids: 1-${MAX_SELLER_PROMOTION_IDS} unique positive integer IDs listed for this org, in the user's priority order. Never guess IDs or substitute an e-Comet org_id for wb_supplier_id. ` +
    'Only calendar=empty means no promotions. For no_prices_access or unknown, report the calendar limitation from promotion_calendar. ' +
    'Generating a file changes nothing in the cabinet: participation, discounts and products stay as they are. ' +
    'Files: eligible (qualifying products with planned price and discount), participating or excluded (auto-discount lists before the start). ' +
    sellerSessionGuidance('promotion files') +
    sellerCabinetRecoveryGuidance +
    'The signed org may switch the active company temporarily, so before browser_job ask the user not to work in the seller cabinet until the job ends. ' +
    "One exports item per promotion in signed order: promotionId, status, counts (the cabinet's product counts) and files [{kind,status,artifact|error}]; a failed item keeps its fresh files, and its error is its first failed file's. " +
    'inPromoActionTotal counts products already participating, even before the start. participating and excluded count products on the auto-discount lists (null when absent). Check «Товар уже участвует в акции» for each product, even in an excluded file. ' +
    'ENTITY_NOT_AVAILABLE: the signed org is unavailable in this WB session. Ask the user to check access to that company. Never substitute another org or drop org. ' +
    'Skipped for its own state, an answer and no failure: announced (the product list appears closer to the start), ended, not_available (the cabinet shows this seller no such promotion), no_products, unsupported_state (a state e-Comet does not handle: offer to report it). ' +
    "Skipped rate_limited, deadline or stopped: not reached; stopReason, or else the last failed promotion's error, says why. " +
    "stopReason rate_limited: the cabinet answered HTTP 429; deadline: the job outlasted its authorization, split the rest into smaller jobs; consecutive_failures: three promotions in a row failed, explain their errors; each needs a new job for the rest on the user's decision. " +
    "stopReason entity_changed with SELLER_ENTITY_CHANGED: the company was switched in the cabinet during the job; finished workbooks are kept; ask the user not to switch companies until the job ends, then a new job for the rest on the user's decision. " +
    "PROMOTION_FILE_NOT_READY: Wildberries gave no fresh file in time; generation changes nothing, so a new job for that promotion is safe on the user's word. " +
    'PROMOTION_FILE_REFUSED: Wildberries refused to generate that file; nothing changed. ' +
    'SELLER_RESPONSE_INVALID with details.httpStatus: Wildberries failed with that HTTP status; with details.wbRefused:true: Wildberries refused; without either: an answer e-Comet does not recognize, an e-Comet defect to report. ' +
    "SELLER_CABINET_UNAUTHORIZED (HTTP 401/403) stops the job: if the cabinet tab is not signed in, the user signs in; if it is, the cabinet may refuse just that one promotion: a new job without it on the user's decision. " +
    `Max ${MAX_SELLER_PROMOTION_IDS} promotions, 100 MiB/XLSX, 500 MiB/job. ` +
    "JOB_ARTIFACT_QUOTA_EXCEEDED: the job's workbooks passed 500 MiB; split the promotions into smaller jobs, each with its own browser_job on the user's decision. " +
    'Artifacts retained for 24 hours, never evicted by another job. ' +
    'Return all resource links; summarize complete/failed/skipped promotions. ' +
    'Never repeat a job automatically, not even a rate-limited one. ' +
    sellerCopiesGuidance +
    'Read every row (openpyxl without read_only). ' +
    sellerRecoveryGuidance +
    'For releaseError, ask the seller to check the active company and keep the completed workbooks. ' +
    BRIDGE_FAILURE_GUIDANCE +
    'LOCAL_STORAGE_FAILED: use details.systemCode/message, never guess. ' +
    'ARTIFACT_TOO_LARGE: no redownload; retain the other workbooks. ' +
    'Metadata/private links only; bytes never enter tool result or model context, no base64. ' +
    'Read/summarize only if separately asked.';
// Generating a promotion's product file changes nothing in the cabinet (owner, 2026-11-16), so the tool carries the live WB
// tools' annotations (wb-client/contract/live.mts) rather than the review export's.
const liveToolAnnotations = { readOnlyHint: true, destructiveHint: false, idempotentHint: false, openWorldHint: true };
export const contract = {
    name: 'wb_seller_promotion_products',
    description: 'Original product XLSX files for WB promotions (акции) with planned prices, discounts and participation. Never changes participation. ' +
        'Use promotion_calendar, one job per org. Always pass org:{"id":wb_supplier_id} for the org listing those IDs to browser_job. ' +
        'Ask the user to stay out of the seller cabinet until the job ends. ' +
        signedDiscovery('wb_seller_promotion_products', 'seller_promotion_products') +
        'Return all private resource links, including fresh workbooks of failed promotions, and summarize skipped and failed promotions; bytes never enter model context. Artifacts are retained for 24 hours. Never repeat a job automatically. ' +
        completeContractGuidance,
    inputSchema: object({ job_id: jobIdProperty }, ['job_id']),
    outputSchema: withRunningAnswer(withOperationDiagnostic(withJobFailure(objectUnion(promotionProductsSuccessSchema, preparationFailure)))),
    annotations: liveToolAnnotations,
    workflow: {
        appliesTo: ['browser_job', 'wb_seller_promotion_products'],
        text: `${promotionProductsContract.trimEnd()} ${authorizationEndGuidance} ${runningAnswerGuidance}`,
    },
};
