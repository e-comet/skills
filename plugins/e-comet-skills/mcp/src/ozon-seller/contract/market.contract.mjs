import { withOperationDiagnostic, withRunningAnswer } from '../../transport/mcp/results.mjs';
import { array, boolean, nonNegativeInteger, nullableNonNegativeInteger, object, objectUnion, positiveInteger, string, } from '../../transport/mcp/schema.mjs';
const hash = { type: 'string', pattern: '^[a-f0-9]{64}$', maxLength: 64 };
const uploadId = { type: 'string', pattern: '^[a-f0-9]{32}$', maxLength: 32 };
export const marketArtifactId = {
    type: 'string',
    pattern: '^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$',
    maxLength: 36,
    description: 'Opaque, one-use workbook reference returned by a completed ozon_seller_bestsellers_report in this session. Expires within ten minutes.',
};
const name = { type: 'string', pattern: '^[a-z][a-z0-9_]{0,63}$', maxLength: 64 };
const names = array(name);
const counts = { type: 'object', additionalProperties: nonNegativeInteger };
const fields = {
    status: { type: 'string', enum: ['accepted', 'partial', 'rejected'] },
    generation_date: { oneOf: [{ type: 'string', pattern: '^[0-9]{4}-[0-9]{2}-[0-9]{2}$', maxLength: 10 }, { type: 'null' }] },
    window_days: nullableNonNegativeInteger,
    rows_seen: nonNegativeInteger,
    rows_accepted: nonNegativeInteger,
    rows_redundant: nonNegativeInteger,
    rows_skipped: nonNegativeInteger,
    recognized_fields: nonNegativeInteger,
    expected_fields: nonNegativeInteger,
    unknown_columns: array(nonNegativeInteger),
    issue_codes: names,
    issue_counts: counts,
    affected_fields: { type: 'object', additionalProperties: names },
    conversion_counts: counts,
    blank_counts: counts,
    unavailable_counts: counts,
};
export const receiptSchema = object(fields, Object.keys(fields));
export const contract = {
    name: 'ozon_market_workbook',
    description: 'Upload a seven-day «Товары на Ozon» XLSX (up to 2 MiB, 1000 products, category-only or unfiltered) to e-Comet only on explicit request. No browser_job for upload. Data is shared with analytics readers even on a read-only connection. Check that remote upload_ozon_market_report exists. For a completed ozon_seller_bestsellers_report in this session, select with its exact artifact_id, including when the user asks to download and upload in one request. Never request paths, bytes or credentials. Download alone requires no upload. ' +
        'For a local file, call remote upload_ozon_market_report with operation "destination". On status "destination", select with the returned account_id. When the old connector lacks destination, select alone. The Windows, macOS or Linux (Zenity) picker shows the known account. A different or unverified account requires desktop confirmation. ' +
        'Pass the returned prepare object unchanged to remote upload_ozon_market_report. On upload_required, send with the original challenge and upload_id. On running poll e_comet_run_result. On uncertain or interrupted send call remote finish with the same upload_id. Wait while pending. Only upload_required allows retrying that send; never start over automatically. ' +
        'Stop on cancellation or failure and relay the message. Ask before selecting a fresh file after an unusable artifact reference. Report localized message, saved, skipped and redundant rows and affected fields, including partial results. On unrecognized_workbook_metadata report the new Ozon format and preservation for investigation; do not retry. Query saved snapshots via query_ozon_market_reports.',
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
    inputSchema: object({
        operation: { type: 'string', enum: ['select', 'send'] },
        artifact_id: marketArtifactId,
        account_id: {
            ...positiveInteger,
            description: 'Picker display hint from remote upload_ozon_market_report destination. Only for file selection without artifact_id.',
        },
        challenge: hash,
        upload_id: uploadId,
    }, ['operation']),
    outputSchema: withRunningAnswer(withOperationDiagnostic(objectUnion(object({
        ok: { const: true },
        status: { const: 'selected' },
        prepare: object({ operation: { const: 'prepare' }, size_bytes: positiveInteger, sha256: hash, challenge: hash }, [
            'operation',
            'size_bytes',
            'sha256',
            'challenge',
        ]),
    }, ['ok', 'status', 'prepare']), object({ ...fields, ok: boolean, message: string }, ['ok', 'message', ...Object.keys(fields)]), object({
        ok: { const: false },
        status: { type: 'string', enum: ['cancelled', 'failed', 'uncertain'] },
        stage: string,
        message: string,
        upload_id: uploadId,
    }, ['ok', 'status', 'stage', 'message'])))),
};
