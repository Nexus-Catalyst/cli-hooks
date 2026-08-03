/**
 * Claude Code session transcript parsing.
 *
 * CC's Stop hook payload carries `transcript_path` — a JSONL file — NOT an
 * inline transcript (assuming otherwise made the store path dead code).
 * Real line shapes, verified against live transcripts 2026-07-11:
 *
 *   {"type":"user","message":{"role":"user","content":"plain string"}}
 *   {"type":"user","message":{"role":"user","content":[{"type":"tool_result",...}]}}
 *   {"type":"assistant","message":{"role":"assistant","content":[{"type":"text","text":"..."}]}}
 *   ...plus content blocks of type "thinking"/"tool_use", and many non-message
 *   line types (system, attachment, custom-title, last-prompt, ...).
 *
 * A "real" user prompt is a user line with non-empty text that isn't a
 * harness-injected <system-reminder> block or a tool_result envelope.
 */
export interface TranscriptLine {
    type?: string;
    message?: {
        role?: string;
        content?: unknown;
    };
}
/**
 * Wait for the transcript file to stop growing, then parse it.
 *
 * CC fires Stop before the turn's final assistant message is flushed to the
 * transcript (observed live 2026-07-11: a stored memory was exactly the turn
 * minus its 1,958-char wrap-up message). Poll the file size until it is
 * stable for one interval, bounded at ~2s total, then parse.
 */
export declare function readStableTranscriptLines(path: string, intervalMs?: number, maxChecks?: number): Promise<TranscriptLine[]>;
/** Parse a CC transcript JSONL file. Returns [] on any read error (fail-open). */
export declare function readTranscriptLines(path: string): TranscriptLine[];
/** Concatenated text blocks of a message's content; '' when there are none. */
export declare function textOfContent(content: unknown): string;
/**
 * The last turn's exchange: the final real user prompt, plus the concatenated
 * text of every assistant message after it (a turn with tool calls spreads its
 * prose across several assistant lines).
 */
export declare function extractLastExchange(lines: TranscriptLine[]): {
    prompt: string;
    response: string;
};
/**
 * Role-labeled excerpt of the most recent exchanges, capped at maxChars.
 * Walks backward so the newest messages are always fully included.
 */
export declare function buildTranscriptWindow(lines: TranscriptLine[], maxChars: number): string;
//# sourceMappingURL=transcript.d.ts.map