import { validateArguments } from '../../../mcp-protocol/registry/validate.mjs';
import { textResult } from '../../../mcp-protocol/results/serialize.mjs';
import { createMarketTransfer } from '../../application/market.mjs';
import { contract } from '../../contract/market.contract.mjs';
import { isRecord } from '../../../shared/values.mjs';
export const createMarketTool = (registry, transfer) => {
    const execute = createMarketTransfer(transfer);
    const answer = registry.answer(contract.name);
    return {
        needsBridge: false,
        longRunning: true,
        run: async (id, args) => {
            if (isRecord(args) && validateArguments(contract.inputSchema, args).ok) {
                const { operation, challenge, upload_id } = args;
                const request = operation === 'select' && !Object.hasOwn(args, 'challenge') && !Object.hasOwn(args, 'upload_id')
                    ? { operation: 'select' }
                    : operation === 'send' && typeof challenge === 'string' && typeof upload_id === 'string'
                        ? { operation: 'send', challenge, upload_id }
                        : undefined;
                if (request) {
                    const result = await execute(request);
                    answer(id, textResult(result, result.status === 'failed' || result.status === 'rejected'));
                    return;
                }
            }
            answer(id, textResult({
                ok: false,
                status: 'failed',
                stage: 'arguments',
                message: 'Use select alone, or send with the original challenge and upload_id.',
            }, true));
        },
    };
};
