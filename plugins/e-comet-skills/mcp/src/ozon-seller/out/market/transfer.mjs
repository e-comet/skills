import { randomUUID } from 'node:crypto';
import { receiptSchema } from '../../contract/market.contract.mjs';
import { MARKET_HANDOFF_TTL_MS } from '../../domain/constants/limits.const.mjs';
import { confirmWorkbook, makeSelection, pickWorkbookForAccount, readWorkbook } from './desktop.mjs';
import { validateSchemaValue } from '../../../shared/schema-validate.mjs';
import { isOneOf, isPositiveSafeInteger, isRecord } from '../../../shared/values.mjs';
const ENDPOINT = 'https://mcp.e-comet.io/uploads/ozon-market-report';
const MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const MAX_RESPONSE_BYTES = 64 * 1024;
const post = async (request, bearer, bytes) => {
    const response = await request(bytes ? ENDPOINT : ENDPOINT + '/ticket', {
        method: 'POST',
        redirect: 'error',
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        cache: 'no-store',
        signal: AbortSignal.timeout(bytes ? 60_000 : 15_000),
        headers: {
            Authorization: 'Bearer ' + bearer,
            'Content-Length': String(bytes?.byteLength ?? 0),
            ...(bytes ? { 'Content-Type': MIME } : {}),
        },
        ...(bytes ? { body: bytes } : {}),
    });
    if (response.status !== 200 || !response.body || response.headers.get('content-type')?.split(';')[0] !== 'application/json') {
        await response.body?.cancel();
        return undefined;
    }
    const reader = response.body.getReader();
    const chunks = [];
    let size = 0;
    try {
        for (;;) {
            const { done, value } = await reader.read();
            if (done)
                break;
            size += value.length;
            if (size > MAX_RESPONSE_BYTES)
                return undefined;
            chunks.push(value);
        }
        const data = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        return data;
    }
    finally {
        await reader.cancel();
    }
};
export const createTransport = (request) => ({
    async exchange(file, uploadId) {
        const data = await post(request, 'ozon-proof-v1.' + uploadId + '.' + file.verifier);
        if (!isRecord(data) ||
            data.sha256 !== file.sha256 ||
            data.size_bytes !== file.bytes.byteLength ||
            !isPositiveSafeInteger(data.account_id) ||
            typeof data.upload_ticket !== 'string' ||
            !/^ozon-upload-v1\.[a-f0-9]{32}\.[a-zA-Z0-9_-]{43}$/u.test(data.upload_ticket) ||
            data.upload_ticket.split('.')[1] !== uploadId)
            throw new Error('Ticket unavailable');
        return { account: data.account_id, bearer: data.upload_ticket };
    },
    async upload(file, ticket) {
        const data = await post(request, ticket.bearer, file.bytes);
        if (!isRecord(data) || !validateSchemaValue(data, receiptSchema))
            return undefined;
        const status = data.status;
        if (!isOneOf(['accepted', 'partial', 'rejected'], status))
            return undefined;
        for (const key of ['issue_counts', 'affected_fields', 'blank_counts', 'conversion_counts', 'unavailable_counts']) {
            const counts = data[key];
            if (!isRecord(counts) || Object.keys(counts).some((field) => !/^[a-z][a-z0-9_]{0,63}$/u.test(field)))
                return undefined;
        }
        return { ...data, status };
    },
});
export const marketTransfer = {
    ...createTransport(fetch),
    pick: pickWorkbookForAccount,
    read: readWorkbook,
    select: makeSelection,
    newArtifactId: randomUUID,
    confirm: confirmWorkbook,
    expire(remove) {
        const expiry = setTimeout(remove, MARKET_HANDOFF_TTL_MS);
        expiry.unref();
        return () => clearTimeout(expiry);
    },
};
