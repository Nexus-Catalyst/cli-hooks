import type { Memory } from './types';
export declare function isHookDisabled(): boolean;
export declare function isPersonaSuppressed(): boolean;
export declare function isDebugEnabled(): boolean;
/**
 * Walk up from cwd to find the nearest .git directory.
 * Returns the git root's directory name so sub-directories of the same repo
 * share one workspace scope and therefore share recent-memory context.
 * Falls back to the last path segment of cwd when no .git is found.
 */
export declare function findProjectSlug(cwd: string): string;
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
export declare function resolveWorkspacePath(workspacePaths?: string[]): string;
/** The agy hook args a turn key is derived from. */
export interface AgyTurnArgs {
    conversationId?: string;
    invocationNum?: number;
    initialNumSteps?: number;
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
export declare function agyTurnKey(args: AgyTurnArgs): string | undefined;
/**
 * Snapshot of every signal that could distinguish the Antigravity CLI from the
 * Antigravity IDE's Agent Window, both of which currently store memories tagged
 * `antigravity`. Debug-only: written to the hook log under NC_DEBUG so
 * one run of each surface tells us which signal actually discriminates.
 *
 * Values are paths and process names, never prompt or memory content.
 */
export declare function collectSurfaceSignals(): Record<string, string>;
export declare function formatSurfaceSignals(): string;
/**
 * Returns true for trivial ack/continuation phrases that don't warrant a
 * recall round-trip ("yes", "go ahead", "sounds good").
 * Short but meaningful task prompts ("Now work on ticket 102") return false.
 */
export declare function isTrivialQuery(query: string): boolean;
/**
 * Build the <nc-context> block written to stdout for injection into the
 * model's context window. Tool-agnostic — same output format for all plugins.
 */
export declare function formatContextBlock(memories: Memory[], personaHint: string | undefined, personaName: string | undefined, injectRole: boolean): string;
//# sourceMappingURL=utils.d.ts.map