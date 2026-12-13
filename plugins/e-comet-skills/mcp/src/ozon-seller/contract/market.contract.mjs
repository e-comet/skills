import { withOperationDiagnostic, withRunningAnswer } from '../../transport/mcp/results.mjs';
import { array, boolean, nonNegativeInteger, nullableNonNegativeInteger, object, objectUnion, positiveInteger, string, } from '../../transport/mcp/schema.mjs';
const hash = { type: 'string', pattern: '^[a-f0-9]{64}$', maxLength: 64 };
const uploadId = { type: 'string', pattern: '^[a-f0-9]{32}$', maxLength: 32 };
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
    description: 'Upload an existing seven-day «Товары на Ozon» XLSX (up to 2 MiB, 1000 products, categories only or unfiltered). Only on explicit request. Explain that this changes account results for analytics readers even on a read-only connection. No browser_job. Never request a path, bytes or credentials. ' +
        'First check that remote upload_ozon_market_report is available. Call this tool with operation "select" for the desktop file picker (Windows, macOS or Linux with system Zenity). Pass only the returned prepare object unchanged to that remote tool. ' +
        'On upload_required call this tool with operation "send", the original challenge and remote upload_id. The user confirms the file and destination on this device. ' +
        'On "running" poll e_comet_run_result with runId. On "uncertain" or interrupted send call remote finish with the same upload_id, never start over. While pending wait before checking again. Only on upload_required may you retry send with the same pair. Stop on cancellation or failure and relay the message. Report saved, skipped and redundant rows and affected fields, including partial results. Query saved snapshots via query_ozon_market_reports.',
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
    inputSchema: object({ operation: { type: 'string', enum: ['select', 'send'] }, challenge: hash, upload_id: uploadId }, ['operation']),
    outputSchema: withRunningAnswer(withOperationDiagnostic(objectUnion(object({
        ok: { const: true },
        status: { const: 'selected' },
        prepare: object({ operation: { const: 'prepare' }, size_bytes: positiveInteger, sha256: hash, challenge: hash }, [
            'operation',
            'size_bytes',
            'sha256',
            'challenge',
        ]),
    }, ['ok', 'status', 'prepare']), object({ ...fields, ok: boolean }, ['ok', ...Object.keys(fields)]), object({
        ok: { const: false },
        status: { type: 'string', enum: ['cancelled', 'failed', 'uncertain'] },
        stage: string,
        message: string,
        upload_id: uploadId,
    }, ['ok', 'status', 'stage', 'message'])))),
};
