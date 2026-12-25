import { scrubPrivateResult } from '../../../plugins/e-comet-skills/mcp/src/handoff/call-result.mjs';
import { SESSION_ID_MAX_BYTES } from '../../../plugins/e-comet-skills/mcp/src/handoff/session.mjs';
import { isRecord } from '../../../plugins/e-comet-skills/mcp/src/shared/values.mjs';
import { SIGNED_LOCAL_TOOLS } from '../../../plugins/e-comet-skills/mcp/src/transport/extension/browser-job-reference.mjs';
const REMOTE = 'mcp__e-comet__browser_job';
const LOCAL_PREFIX = 'mcp__e-comet-local__';
const SIGNED = new Set([...SIGNED_LOCAL_TOOLS].map((name) => LOCAL_PREFIX + name));
// The native host persists Error text, not arbitrary Error.code properties.
// Use the existing closed JSON outcome format so feedback retains the handoff cause.
export const failure = (code, message, stage = 'handoff', extra = {}) => Object.assign(new Error(JSON.stringify({ ok: false, code, stage, ...extra, message })), { code });
const sessionId = (exec) => {
    const id = exec.agent?.session?.header?.id;
    if (typeof id !== 'string' || !id || Buffer.byteLength(id) > SESSION_ID_MAX_BYTES.BROWSER_JOB)
        throw failure('HANDOFF_INVALID_SESSION', 'The native agent has no valid session identity.');
    return id;
};
const privateFields = new Set(['trigger_url', 'triggerUrl', 'job_ids', 'token']);
const ALLOWED_REMOTE_JOB_FIELDS = new Set(['job_id', 'expires_at', 'next_step']);
const collectLegacySecrets = (value) => {
    const secrets = [];
    const seen = new Set();
    const visit = (item) => {
        if (typeof item === 'string') {
            if (/^\s*(?:\{|\[|")/u.test(item)) {
                try {
                    visit(JSON.parse(item));
                }
                catch {
                    /* Ignore non-JSON strings. */
                }
            }
            return;
        }
        if (item === null || typeof item !== 'object' || seen.has(item))
            return;
        seen.add(item);
        if (Array.isArray(item)) {
            for (const entry of item)
                visit(entry);
            return;
        }
        for (const [key, entry] of Object.entries(item)) {
            if ((key === 'trigger_url' || key === 'triggerUrl' || key === 'token') && typeof entry === 'string' && entry.length > 0) {
                secrets.push(entry);
            }
            else {
                visit(entry);
            }
        }
    };
    visit(value);
    return secrets;
};
// Sanitize unexpected legacy URL/token fields without extracting job_ids[0] or touching valid job_id responses.
const sanitize = (value) => scrubPrivateResult(value, collectLegacySecrets(value), privateFields, '[authorization removed]');
const projectRemoteJobObject = (value) => {
    const projected = {};
    for (const [key, entry] of Object.entries(value)) {
        if (ALLOWED_REMOTE_JOB_FIELDS.has(key) && typeof entry === 'string') {
            projected[key] = entry;
        }
    }
    return projected;
};
// In normal remote browser_job responses, project ONLY documented fields (job_id, expires_at, next_step).
const sanitizeRemote = (raw) => {
    const scrubbed = sanitize(raw);
    if (!isRecord(scrubbed) || scrubbed.isError === true)
        return scrubbed;
    const next = { ...scrubbed };
    if (isRecord(scrubbed.structuredContent) && scrubbed.structuredContent.ok !== false) {
        next.structuredContent = projectRemoteJobObject(scrubbed.structuredContent);
    }
    if (Array.isArray(scrubbed.content)) {
        next.content = scrubbed.content.map((item) => {
            if (!isRecord(item) || item.type !== 'text' || typeof item.text !== 'string')
                return item;
            if (!/^\s*\{/u.test(item.text))
                return item;
            try {
                const parsed = JSON.parse(item.text);
                if (isRecord(parsed) && parsed.ok !== false) {
                    return { ...item, text: JSON.stringify(projectRemoteJobObject(parsed)) };
                }
            }
            catch {
                /* Keep non-JSON text scrubbed as returned by sanitize(). */
            }
            return item;
        });
    }
    return next;
};
/** Owns exact native invocations for browser jobs (pass-through job_id) and feedback handoffs. */
export function createAdapter({ dataDirectory, feedback }) {
    if (typeof dataDirectory !== 'string' || !dataDirectory)
        throw new TypeError('A dedicated dataDirectory is required.');
    const permitted = new Map();
    const relevant = (name) => name === REMOTE || SIGNED.has(name) || feedback.tools.has(name);
    function validate(exec) {
        sessionId(exec);
        if (feedback.tools.has(exec.name))
            feedback.validate(exec);
        if (SIGNED.has(exec.name)) {
            if (!isRecord(exec.arguments))
                throw failure('INVALID_TOOL_ARGUMENTS', 'Local tool arguments must be an object.', 'arguments');
            if (Object.hasOwn(exec.arguments, 'triggerUrl') || Object.hasOwn(exec.arguments, 'trigger_url'))
                throw failure('INVALID_TOOL_ARGUMENTS', 'Remove triggerUrl and trigger_url; pass only job_id from browser_job.', 'arguments');
        }
    }
    async function preExecute(exec, next) {
        if (!relevant(exec.name))
            return next();
        try {
            sessionId(exec);
            if (feedback.tools.has(exec.name))
                await feedback.hydrate(exec);
            validate(exec);
        }
        catch (error) {
            return { kind: 'deny', reason: isRecord(error) ? error.message : undefined };
        }
        const decision = await next();
        // ToolRuntime resolves native ask approvals after this waterfall. Its execution
        // gate dispatches only approved asks; retain the exact token without changing policy.
        if (['allow', 'ask'].includes(decision.kind) && !exec.signal.aborted)
            permitted.set(exec.token, { session: sessionId(exec), name: exec.name, executing: false });
        return decision;
    }
    async function execute(exec, next) {
        if (!relevant(exec.name))
            return next();
        const permit = permitted.get(exec.token);
        if (!permit || permit.name !== exec.name || permit.session !== sessionId(exec))
            throw failure('HANDOFF_UNATTESTED', 'The native pre-execution lifecycle is missing.');
        if (exec.signal.aborted)
            throw failure('HANDOFF_CANCELLED', 'The native call was cancelled before dispatch.');
        permit.executing = true;
        try {
            return await next();
        }
        finally {
            permit.executing = false;
        }
    }
    function attest(exec) {
        validate(exec);
        const permit = permitted.get(exec.token);
        if (!permit?.executing || permit.name !== exec.name || permit.session !== sessionId(exec))
            throw failure('HANDOFF_UNATTESTED', 'The native execution lifecycle is missing.');
        if (exec.signal.aborted)
            throw failure('HANDOFF_CANCELLED', 'The native call was cancelled before dispatch.');
    }
    function wrapToolDefinition(definition) {
        if (!relevant(definition.name))
            return definition;
        const wrapped = {
            ...definition,
            async execute(args, exec) {
                attest(exec);
                if (feedback.tools.has(exec.name))
                    return feedback.run(exec, definition.execute.bind(definition));
                if (SIGNED.has(exec.name)) {
                    let message;
                    try {
                        return sanitize(await definition.execute(args, exec));
                    }
                    catch (error) {
                        message = error instanceof Error ? error.message : 'The local MCP call failed.';
                    }
                    throw new Error(String(sanitize(message)));
                }
                const raw = await definition.execute(args, exec);
                if (exec.name !== REMOTE)
                    return raw;
                return sanitizeRemote(raw);
            },
        };
        if (definition.name === REMOTE) {
            // A bridge projector must never restore a cached, unsanitized legacy upstream result.
            delete wrapped.projectContent;
            delete wrapped.finalizeContent;
        }
        return wrapped;
    }
    function result(exec, outcome) {
        feedback.commit(exec, outcome);
        permitted.delete(exec.token);
    }
    return { wrapToolDefinition, preExecute, execute, result, settle: feedback.settle };
}
// The host context's event registration, as this adapter uses it.
export function installAdapter(ctx, adapter) {
    // Wrap policies that may short-circuit with ask/deny instead of invoking next.
    ctx.on('tools/pre-execute', adapter.preExecute, { prepend: true });
    ctx.on('tools/execute', adapter.execute);
    ctx.on('tools/result', adapter.result);
}
