"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MAX_SEEN_IDS = void 0;
exports.capSeenIds = capSeenIds;
exports.loadPluginSession = loadPluginSession;
exports.savePluginSession = savePluginSession;
exports.claimOnce = claimOnce;
const fs_1 = require("fs");
const path_1 = require("path");
const os_1 = require("os");
/**
 * Cap on injected-memory ids carried in a session. exclude_ids tells the server
 * what the model has already seen so it can send replacements; left unbounded on
 * a long-lived conversation it eventually excludes everything worth recalling.
 */
exports.MAX_SEEN_IDS = 40;
/** Keep the most recently injected ids, discarding the oldest. */
function capSeenIds(ids) {
    return ids.slice(-exports.MAX_SEEN_IDS);
}
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;
function sessionDir() {
    return (0, path_1.join)((0, os_1.homedir)(), '.cache', 'nc-plugin', 'sessions');
}
function sessionPath(sessionId) {
    const safe = sessionId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80);
    return (0, path_1.join)(sessionDir(), `${safe}.json`);
}
function fresh() {
    return { seenIds: [], lastPersona: undefined, turn: 0, startedAt: Date.now() };
}
function loadPluginSession(sessionId) {
    try {
        const p = sessionPath(sessionId);
        if (!(0, fs_1.existsSync)(p))
            return fresh();
        const state = JSON.parse((0, fs_1.readFileSync)(p, 'utf8'));
        if (Date.now() - state.startedAt > SESSION_TTL_MS)
            return fresh();
        return state;
    }
    catch {
        return fresh();
    }
}
function savePluginSession(sessionId, state) {
    try {
        const dir = sessionDir();
        if (!(0, fs_1.existsSync)(dir))
            (0, fs_1.mkdirSync)(dir, { recursive: true });
        (0, fs_1.writeFileSync)(sessionPath(sessionId), JSON.stringify(state), 'utf8');
    }
    catch {
        // Non-fatal — worst case is repeated injection next turn.
    }
}
const CLAIM_TTL_MS = 60 * 60 * 1000;
function claimPath(key) {
    const safe = key.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
    return (0, path_1.join)((0, os_1.homedir)(), '.cache', 'nc-plugin', 'claims', `${safe}.claim`);
}
/**
 * Claim one hook event so exactly one process acts on it, even when several
 * fire concurrently. A user who runs both the Antigravity IDE and the CLI has
 * the plugin registered at two scopes, and agy runs *both* copies of the hook
 * for the same turn — without this, the turn is recalled twice and stored twice
 * (duplicate memory rows plus a double summarization enqueue).
 *
 * Atomicity comes from O_EXCL create, which is atomic on Linux, macOS and
 * Windows alike. Fails *open* (returns true) on any unexpected error: a
 * duplicate memory is a far cheaper failure than a silently dropped one.
 */
function claimOnce(key) {
    const path = claimPath(key);
    try {
        (0, fs_1.mkdirSync)((0, path_1.join)((0, os_1.homedir)(), '.cache', 'nc-plugin', 'claims'), { recursive: true });
        // A claim left behind by a crashed process must not wedge this key forever.
        try {
            if (Date.now() - (0, fs_1.statSync)(path).mtimeMs > CLAIM_TTL_MS)
                (0, fs_1.unlinkSync)(path);
        }
        catch {
            // no stale claim to clear
        }
        (0, fs_1.closeSync)((0, fs_1.openSync)(path, 'wx'));
        return true;
    }
    catch (err) {
        if (err?.code === 'EEXIST')
            return false;
        return true;
    }
}
//# sourceMappingURL=session.js.map