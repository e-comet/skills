import { MAX_MARKET_HANDOFFS, MAX_MARKET_WORKBOOK_BYTES } from '../domain/constants/limits.const.mjs';
import { marketReceiptMessage } from '../domain/converters/market-receipt.converter.mjs';
const failure = (stage, message) => ({ ok: false, status: 'failed', stage, message });
const cancelled = (stage) => ({
    ok: false,
    status: 'cancelled',
    stage,
    message: 'Cancelled on this device. No workbook sent. Stop here.',
});
const uncertain = (stage, upload_id) => ({
    ok: false,
    status: 'uncertain',
    stage,
    upload_id,
    message: 'Check upload_ozon_market_report with operation finish and this upload_id. Only retry send if it returns upload_required. Never prepare a second job.',
});
export const createMarketTransfer = (transfer) => {
    const selections = new Map();
    const artifacts = new Map();
    let busy = false;
    const rememberArtifact = (sessionScope, artifact, account) => {
        if (artifact.size < 1 || artifact.size > MAX_MARKET_WORKBOOK_BYTES)
            return undefined;
        if (artifacts.size >= MAX_MARKET_HANDOFFS) {
            const oldest = artifacts.keys().next().value;
            if (oldest !== undefined) {
                artifacts.get(oldest)?.clear();
                artifacts.delete(oldest);
            }
        }
        const id = transfer.newArtifactId();
        artifacts.set(id, { sessionScope, artifact: { ...artifact }, account, clear: transfer.expire(() => artifacts.delete(id)) });
        return id;
    };
    const readUnchangedArtifact = async ({ path, size, sha256 }) => {
        const workbook = await transfer.read(path);
        return workbook !== 'invalid' && workbook.bytes.byteLength === size && workbook.sha256 === sha256 ? workbook : undefined;
    };
    const select = async (sessionScope, { account, artifactId }) => {
        if (selections.size >= MAX_MARKET_HANDOFFS)
            return failure('selection', 'Finish a previous selection or wait ten minutes for it to expire.');
        let file;
        let artifact;
        let expectedAccount = account;
        if (artifactId !== undefined) {
            const published = artifacts.get(artifactId);
            if (published?.sessionScope !== sessionScope)
                return failure('artifact', 'This workbook reference is unavailable, expired or already used. Ask before selecting a fresh file.');
            artifacts.delete(artifactId);
            published.clear();
            artifact = published.artifact;
            expectedAccount = published.account;
            const workbook = await readUnchangedArtifact(artifact);
            if (!workbook)
                return failure('artifact', 'The exported workbook changed or is unavailable. Ask before selecting a fresh file.');
            file = transfer.select(workbook);
        }
        else {
            try {
                file = await transfer.pick(account);
            }
            catch {
                return failure('selection', 'File selection is unavailable here. Use a Windows, macOS or Linux desktop. Linux requires system Zenity.');
            }
        }
        if (file === 'cancelled')
            return cancelled('selection');
        if (file === 'invalid')
            return failure('selection', 'Choose a readable, original XLSX up to 2 MiB in the desktop file picker.');
        const { challenge, sha256, bytes } = file;
        selections.set(challenge, {
            sessionScope,
            file,
            attempts: 0,
            clear: transfer.expire(() => selections.delete(challenge)),
            ...(artifact === undefined ? {} : { artifact }),
            ...(expectedAccount === undefined ? {} : { expectedAccount }),
        });
        return { ok: true, status: 'selected', prepare: { operation: 'prepare', challenge, sha256, size_bytes: bytes.byteLength } };
    };
    const send = async (sessionScope, challenge, uploadId) => {
        const pending = selections.get(challenge);
        if (pending?.sessionScope !== sessionScope || (pending.uploadId && pending.uploadId !== uploadId))
            return failure('selection', 'No matching selection on this device. Check the original upload with finish before asking to select again.');
        const discard = () => {
            pending.clear();
            selections.delete(challenge);
        };
        const { file } = pending;
        pending.uploadId = uploadId;
        if (++pending.attempts > 3) {
            discard();
            return failure('exchange', 'Transfer retry limit reached. Check the same upload with finish and report the outcome. Do not retry automatically.');
        }
        let ticket;
        try {
            ticket = await transfer.exchange(file, uploadId);
        }
        catch {
            return uncertain('exchange', uploadId);
        }
        if (pending.account !== undefined && pending.account !== ticket.account) {
            discard();
            return failure('confirmation', 'The destination changed. Transfer stopped. Check the original job with finish.');
        }
        if (pending.account === undefined) {
            try {
                if (ticket.account !== pending.expectedAccount &&
                    !(await transfer.confirm(file.name, ticket.account, pending.expectedAccount))) {
                    discard();
                    return cancelled('confirmation');
                }
            }
            catch {
                discard();
                return failure('confirmation', 'Could not confirm on this device. No workbook sent. Use a desktop with native dialogs. Linux requires system Zenity.');
            }
            pending.account = ticket.account;
        }
        if (pending.artifact && !(await readUnchangedArtifact(pending.artifact))) {
            discard();
            return failure('artifact', 'The exported workbook changed or is unavailable. No workbook sent. Check the original job with finish and ask before selecting a fresh file.');
        }
        if (!selections.has(challenge))
            return failure('selection', 'Selection expired. Check the original job with finish before selecting again.');
        try {
            const receipt = await transfer.upload(file, ticket);
            if (receipt) {
                discard();
                return { ...receipt, ok: receipt.status !== 'rejected', message: marketReceiptMessage(receipt) };
            }
        }
        catch {
            // The server may already have accepted the body.
        }
        return uncertain('upload', uploadId);
    };
    const execute = async (request, sessionScope) => {
        if (sessionScope === undefined)
            return failure('session', 'The desktop host did not identify this session. Upload stopped. Open a chat in a supported desktop host.');
        if (busy)
            return failure('selection', 'A workbook operation is active. Wait for its result before continuing.');
        busy = true;
        try {
            return request.operation === 'select'
                ? await select(sessionScope, request)
                : await send(sessionScope, request.challenge, request.upload_id);
        }
        finally {
            busy = false;
        }
    };
    return { execute, rememberArtifact };
};
