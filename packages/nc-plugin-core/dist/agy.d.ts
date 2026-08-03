import type { SupportedTool } from './types';
/** The agy hook args both PreInvocation and PostInvocation deliver on stdin. */
export interface AgyHookArgs {
    conversationId?: string;
    invocationNum?: number;
    initialNumSteps?: number;
    transcriptPath?: string;
    artifactDirectoryPath?: string;
    workspacePaths?: string[];
}
/**
 * Which Antigravity surface invoked the hook.
 *
 * Read from the paths agy hands us, not from the environment: the CLI and the
 * IDE keep their state under distinct product dirs (`antigravity-cli/brain/…`
 * vs `antigravity-ide/brain/…`), and that shows up in stdin on every call.
 * (GEMINI_CLI_IDE_WORKSPACE_PATH, long assumed to be the discriminator, is set
 * by *neither* surface — verified against both, 2026-07-14.)
 */
export declare function detectAgySurface(args: AgyHookArgs): SupportedTool;
/**
 * The user's prompt for the turn now starting.
 *
 * agy does not pass the prompt to PreInvocation, but it has already appended it
 * to the transcript by the time the hook runs — so the hook can recall against
 * what the user actually asked instead of a stand-in like the workspace name.
 * agy wraps it in <USER_REQUEST> and appends metadata blocks; both are stripped.
 */
export declare function readAgyPrompt(transcriptPath: string | undefined): string;
/**
 * The turn agy just completed: the last user prompt, plus the final assistant
 * response. A PLANNER_RESPONSE carrying tool_calls is an intermediate step
 * rather than the answer, so it is not a turn worth storing.
 */
export declare function readAgyLastExchange(transcriptPath: string | undefined): {
    prompt: string;
    response: string;
} | undefined;
//# sourceMappingURL=agy.d.ts.map