import { validateArguments } from '../../../mcp-protocol/registry/validate.mjs';
import { textResult } from '../../../mcp-protocol/results/serialize.mjs';
import { contract } from '../../contract/market.contract.mjs';
import { isPositiveSafeInteger, isRecord } from '../../../shared/values.mjs';
// Parse boundary: a picker receives only a display hint or a reference minted by this MCP session.
const parseRequest = (args) => {
    if (!isRecord(args) || !validateArguments(contract.inputSchema, args).ok)
        return undefined;
    const { operation, challenge, upload_id, artifact_id, account_id } = args;
    if (operation === 'select' && challenge === undefined && upload_id === undefined) {
        if (typeof artifact_id === 'string' && account_id === undefined)
            return { operation, artifactId: artifact_id };
        if (artifact_id === undefined)
            return isPositiveSafeInteger(account_id) ? { operation, account: account_id } : { operation };
    }
    if (operation === 'send' &&
        typeof challenge === 'string' &&
        typeof upload_id === 'string' &&
        artifact_id === undefined &&
        account_id === undefined)
        return { operation, challenge, upload_id };
    return undefined;
};
export const createMarketTool = (registry, execute) => {
    const answer = registry.answer(contract.name);
    return {
        needsBridge: false,
        longRunning: true,
        run: async (id, args, sessionScope) => {
            const request = parseRequest(args);
            if (request) {
                const result = await execute(request, sessionScope);
                answer(id, textResult(result, result.status === 'failed' || result.status === 'rejected'));
                return;
            }
            answer(id, textResult({
                ok: false,
                status: 'failed',
                stage: 'arguments',
                message: 'Use select with at most one artifact_id or account_id, or send with the original challenge and upload_id.',
            }, true));
        },
    };
};
