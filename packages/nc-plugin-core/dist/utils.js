"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isHookDisabled = isHookDisabled;
exports.isPersonaSuppressed = isPersonaSuppressed;
exports.isDebugEnabled = isDebugEnabled;
exports.findProjectSlug = findProjectSlug;
exports.resolveWorkspacePath = resolveWorkspacePath;
exports.agyTurnKey = agyTurnKey;
exports.collectSurfaceSignals = collectSurfaceSignals;
exports.formatSurfaceSignals = formatSurfaceSignals;
exports.isTrivialQuery = isTrivialQuery;
exports.formatContextBlock = formatContextBlock;
const fs_1 = require("fs");
const path_1 = require("path");
const personas_1 = require("./personas");
const TRUTHY_ENV_VALUES = new Set(['1', 'true', 'yes', 'on']);
function isTruthyEnv(name) {
    const value = process.env[name];
    if (value === undefined)
        return false;
    return TRUTHY_ENV_VALUES.has(value.trim().toLowerCase());
}
function isHookDisabled() {
    return isTruthyEnv('NC_HOOK_DISABLE');
}
function isPersonaSuppressed() {
    return isTruthyEnv('NC_HOOK_SUPPRESS_PERSONA');
}
function isDebugEnabled() {
    return isTruthyEnv('NC_DEBUG') || isTruthyEnv('NC_HOOK_DEBUG');
}
/**
 * Walk up from cwd to find the nearest .git directory.
 * Returns the git root's directory name so sub-directories of the same repo
 * share one workspace scope and therefore share recent-memory context.
 * Falls back to the last path segment of cwd when no .git is found.
 */
function findProjectSlug(cwd) {
    // The Antigravity IDE invokes project-scope hooks with a path ending in the
    // .agents config dir rather than the project root (observed 2026-07-12: the
    // IDE recall briefing scoped to workspace ".agents"). The marker dir is
    // never the project — step up to its parent before deriving anything.
    let start = cwd;
    if ((0, path_1.basename)(start) === '.agents')
        start = (0, path_1.dirname)(start);
    let dir = start;
    for (let i = 0; i < 12; i++) {
        if ((0, fs_1.existsSync)((0, path_1.join)(dir, '.git')))
            return (0, path_1.basename)(dir);
        const parent = (0, path_1.dirname)(dir);
        if (parent === dir)
            break;
        dir = parent;
    }
    return (0, path_1.basename)(start);
}
/**
 * Resolve the directory whose slug scopes a memory, in descending order of trust:
 *
 *   1. `workspacePaths[0]` from the hook's stdin args — agy sends the user's real
 *      project here (PreInvocation *and* PostInvocation; the pre-hook used to
 *      discard stdin on the stale assumption that agy always sent `{}`).
 *   2. GEMINI_CLI_IDE_WORKSPACE_PATH — set by the Antigravity IDE.
 *   3. process.cwd() — last resort, and a trap: agy runs a plugin-scope hook with
 *      cwd set to the *plugin's own install dir*, which is never the user's project.
 *
 * Pure stdin + env, so it behaves the same on Linux, macOS and Windows.
 */
function resolveWorkspacePath(workspacePaths) {
    const fromArgs = workspacePaths?.find(p => typeof p === 'string' && p.length > 0);
    if (fromArgs)
        return fromArgs;
    const fromEnv = process.env.GEMINI_CLI_IDE_WORKSPACE_PATH;
    if (fromEnv)
        return fromEnv;
    return process.cwd();
}
/**
 * Identity of a single agy turn, shared by every hook copy that fires for it.
 *
 * `invocationNum` alone is NOT enough: it counts invocations within one agy
 * process and resets to 0 when a conversation is resumed (`agy -c`), so two
 * resumed turns of the same conversation would collide — and a collision here
 * means a real turn is mistaken for a duplicate and silently never stored.
 * `initialNumSteps` (the transcript length agy reports at invocation time) is
 * identical across the copies of one turn but grows with every turn, which is
 * exactly the property the key needs.
 *
 * Returns undefined when agy gives us nothing to key on — callers must then
 * fall through and do the work rather than risk dropping it.
 */
function agyTurnKey(args) {
    if (args.conversationId === undefined)
        return undefined;
    if (args.invocationNum === undefined && args.initialNumSteps === undefined)
        return undefined;
    return `${args.conversationId}-s${args.initialNumSteps ?? 0}-i${args.invocationNum ?? 0}`;
}
/**
 * Snapshot of every signal that could distinguish the Antigravity CLI from the
 * Antigravity IDE's Agent Window, both of which currently store memories tagged
 * `antigravity`. Debug-only: written to the hook log under NC_DEBUG so
 * one run of each surface tells us which signal actually discriminates.
 *
 * Values are paths and process names, never prompt or memory content.
 */
function collectSurfaceSignals() {
    const signals = {
        cwd: process.cwd(),
        ppid: String(process.ppid ?? ''),
        parent_cmdline: readParentCmdline(),
    };
    for (const [key, value] of Object.entries(process.env)) {
        if (/^(GEMINI|ANTIGRAVITY|AGY|TERM_PROGRAM|VSCODE)/.test(key)) {
            signals[key] = value ?? '';
        }
    }
    return signals;
}
/**
 * Parent process command line, which names the product that invoked the hook.
 * Linux-only (/proc); returns '' elsewhere, so no caller may depend on it.
 */
function readParentCmdline() {
    try {
        const raw = (0, fs_1.readFileSync)(`/proc/${process.ppid}/cmdline`, 'utf8');
        return raw.replace(/\0/g, ' ').trim();
    }
    catch {
        return '';
    }
}
/**
 * Ancestor process chain (cmdline + cwd per level). agy invokes CLI hooks with
 * cwd set to the plugin's own install dir, so the user's project dir survives
 * only on the agy process itself — this is how we find out whether it does.
 * Linux-only (/proc).
 */
function readAncestorChain(levels = 4) {
    const chain = [];
    let pid = process.ppid;
    for (let i = 0; i < levels && pid > 1; i++) {
        try {
            const cmdline = (0, fs_1.readFileSync)(`/proc/${pid}/cmdline`, 'utf8').replace(/\0/g, ' ').trim();
            let cwd = '';
            try {
                cwd = (0, fs_1.readlinkSync)(`/proc/${pid}/cwd`);
            }
            catch {
                // cwd is only readable for our own uid
            }
            chain.push(`pid=${pid} cwd=${cwd} cmd=${cmdline.slice(0, 120)}`);
            const stat = (0, fs_1.readFileSync)(`/proc/${pid}/stat`, 'utf8');
            // stat: "pid (comm) state ppid ..." — comm may contain spaces/parens.
            const afterComm = stat.slice(stat.lastIndexOf(')') + 1).trim().split(/\s+/);
            pid = Number(afterComm[1]);
            if (!Number.isFinite(pid))
                break;
        }
        catch {
            break;
        }
    }
    return chain;
}
function formatSurfaceSignals() {
    const signals = collectSurfaceSignals();
    const lines = Object.entries(signals).map(([k, v]) => `      ${k}=${v}`);
    for (const ancestor of readAncestorChain()) {
        lines.push(`      ancestor: ${ancestor}`);
    }
    return lines.join('\n');
}
const CONTINUATION_RE = /^(yes|no|ok(ay)?|sure|yep|nah|yeah|agreed|correct|right|perfect|great|awesome|sounds?\s+good|looks?\s+good|will\s+do|on\s+it|got\s+it|do\s+(it|that)(\s+please)?|please\s+(do|proceed|continue|start)(\s+that)?|go(\s+(ahead|for\s+it))?|proceed|continue|next|start\s+it|carry\s+on|move\s+on|make\s+it\s+so|fire\s+away|let'?s?\s+(go|do\s+it)|yes[\s,]+please(\s+do(\s+that)?)?|please\s+do\s+that)[\s!.,?]*$/i;
/**
 * Returns true for trivial ack/continuation phrases that don't warrant a
 * recall round-trip ("yes", "go ahead", "sounds good").
 * Short but meaningful task prompts ("Now work on ticket 102") return false.
 */
function isTrivialQuery(query) {
    if (query.length < 10)
        return true;
    if (query.length < 75 && CONTINUATION_RE.test(query))
        return true;
    return false;
}
/**
 * Build the <nc-context> block written to stdout for injection into the
 * model's context window. Tool-agnostic — same output format for all plugins.
 */
function formatContextBlock(memories, personaHint, personaName, injectRole) {
    const lines = ['<nc-context>'];
    if (injectRole && personaName) {
        const entry = personas_1.PERSONAS[personaName];
        if (entry) {
            lines.push(`→ Role: ${entry.fullName} (${entry.role})`);
            lines.push(`  ${entry.summary}`);
            lines.push('');
        }
        else if (personaHint) {
            lines.push(`→ Call ${personaHint}`);
            lines.push('');
        }
    }
    else if (personaHint && !injectRole) {
        lines.push(`→ Persona: ${personaName ?? personaHint}`);
        lines.push('');
    }
    lines.push('Relevant memories from prior sessions:');
    lines.push('');
    for (const mem of memories) {
        const id = mem.id ? `[${mem.id.slice(0, 8)}] ` : '';
        lines.push(`- ${id}${mem.content.trim()}`);
    }
    lines.push('');
    lines.push('→ call get_memory_detail(\'<id>\') for full context on any memory above');
    lines.push('</nc-context>');
    return lines.join('\n');
}
//# sourceMappingURL=utils.js.map