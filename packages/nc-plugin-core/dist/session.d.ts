export interface PluginSession {
    /** Memory IDs already injected into this session. */
    seenIds: string[];
    /** Last persona name injected (e.g. "riley") — undefined means none yet. */
    lastPersona: string | undefined;
    turn: number;
    startedAt: number;
    /**
     * Fingerprint (prompt hash) of the last exchange stored to NC, shared
     * across hooks so UserPromptSubmit(N+1) and SessionEnd never double-store
     * the same turn.
     */
    lastStoredFingerprint?: string;
    /**
     * Fingerprint of the prompt the last recall ran on. agy re-invokes the model
     * after tool calls and fires PreInvocation each time, so one user prompt can
     * reach the hook several times — this keeps it to one recall per prompt.
     */
    lastRecalledFingerprint?: string;
    /**
     * Highest agy invocationNum seen in this session. agy counts invocations
     * within a chat and restarts the count on a new one while REUSING the
     * conversationId (observed in the IDE Agent Window), so a drop is the only
     * signal that a new chat began.
     */
    lastInvocationNum?: number;
}
/**
 * Cap on injected-memory ids carried in a session. exclude_ids tells the server
 * what the model has already seen so it can send replacements; left unbounded on
 * a long-lived conversation it eventually excludes everything worth recalling.
 */
export declare const MAX_SEEN_IDS = 40;
/** Keep the most recently injected ids, discarding the oldest. */
export declare function capSeenIds(ids: string[]): string[];
export declare function loadPluginSession(sessionId: string): PluginSession;
export declare function savePluginSession(sessionId: string, state: PluginSession): void;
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
export declare function claimOnce(key: string): boolean;
//# sourceMappingURL=session.d.ts.map