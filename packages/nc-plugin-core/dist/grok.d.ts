/**
 * Grok (xAI CLI) hook event. Grok fires Claude-Code-style hooks but with
 * camelCase field names and snake_case event values (verified 2026-07-15).
 * The `stop` event is the only one that carries a transcript path.
 */
export interface GrokHookEvent {
    hookEventName?: string;
    sessionId?: string;
    cwd?: string;
    workspaceRoot?: string;
    transcriptPath?: string;
    promptId?: string;
    reason?: string;
}
/**
 * The last complete exchange in a Grok session transcript.
 *
 * Grok logs the conversation as ACP session-update events in `updates.jsonl`,
 * one JSON object per line. The user's prompt is a `user_message_chunk`, the
 * model's answer is a run of `agent_message_chunk`s, and `agent_thought_chunk`
 * is reasoning we skip. We join every agent_message_chunk that follows the
 * final user_message_chunk.
 *
 * Returns undefined when the transcript holds no complete exchange yet.
 */
export declare function readGrokLastExchange(transcriptPath: string | undefined): {
    prompt: string;
    response: string;
} | undefined;
//# sourceMappingURL=grok.d.ts.map