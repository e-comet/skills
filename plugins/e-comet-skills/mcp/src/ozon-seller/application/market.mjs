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
    let busy = false;
    const select = async () => {
        if (selections.size >= 8)
            return failure('selection', 'Finish a previous selection or wait ten minutes for it to expire.');
        let file;
        try {
            file = await transfer.pick();
        }
        catch {
            return failure('selection', 'File selection is unavailable here. Use a Windows, macOS or Linux desktop. Linux requires system Zenity.');
        }
        if (file === 'cancelled')
            return cancelled('selection');
        if (file === 'invalid')
            return failure('selection', 'Choose a readable, original XLSX up to 2 MiB in the desktop file picker.');
        const { challenge, sha256, bytes } = file;
        selections.set(challenge, { file, attempts: 0, clear: transfer.expire(() => selections.delete(challenge)) });
        return { ok: true, status: 'selected', prepare: { operation: 'prepare', challenge, sha256, size_bytes: bytes.byteLength } };
    };
    const send = async (challenge, uploadId) => {
        const pending = selections.get(challenge);
        if (!pending || (pending.uploadId && pending.uploadId !== uploadId))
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
                if (!(await transfer.confirm(file.name, ticket.account))) {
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
        if (!selections.has(challenge))
            return failure('selection', 'Selection expired. Check the original job with finish before selecting again.');
        try {
            const receipt = await transfer.upload(file, ticket);
            if (receipt) {
                discard();
                return { ...receipt, ok: receipt.status !== 'rejected' };
            }
        }
        catch {
            // The server may already have accepted the body.
        }
        return uncertain('upload', uploadId);
    };
    return async (request) => {
        if (busy)
            return failure('selection', 'A workbook operation is active. Wait for its result before continuing.');
        busy = true;
        try {
            return request.operation === 'select' ? await select() : await send(request.challenge, request.upload_id);
        }
        finally {
            busy = false;
        }
    };
};
