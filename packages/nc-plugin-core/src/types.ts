// 'antigravity' is the CLI; 'antigravity-ide' is the IDE's Agent Window. They are
// separate surfaces with separate support levels, so they tag separately.
export type SupportedTool =
  | 'claude-code'
  | 'cursor'
  | 'codex'
  | 'antigravity'
  | 'antigravity-ide'
  | 'grok';

export interface Memory {
  id: string;
  content: string;
  workspace?: string;
  tool?: string;
  timestamp: string;
  relevance_score?: number;
}

export interface RecallRequest {
  query: string;
  workspace: string;
  tool: SupportedTool;
  max_results?: number;
  /** Memory IDs already in the model's context this session — server uses these to find replacements. */
  exclude_ids?: string[];
  /**
   * On session start (turn 0), request N most-recent workspace memories as a
   * "where were we" briefing prepended to semantic results. Omit on subsequent turns.
   */
  include_recent_count?: number;
}

export interface RecallResponse {
  memories: Memory[];
  persona_hint?: string;
  /** Persona name (e.g. "ed") — hook uses this to look up the role summary locally. */
  persona_name?: string;
  ok: boolean;
  skipped?: boolean;
  error?: string;
}

export interface StoreRequest {
  prompt: string;
  response_summary: string;
  workspace: string;
  tool: SupportedTool;
  timestamp: string;
}

export interface StoreResponse {
  memory_id: string;
  ok: boolean;
  error?: string;
}

export interface NcConfig {
  apiKey: string;
  baseUrl: string;
  maxResults: number;
  pluginVersion: string;
}

// Claude Code hook event shapes (stdin JSON)
export interface CcUserPromptSubmitEvent {
  hook_event_name: 'UserPromptSubmit';
  session_id: string;
  /** Path to the session transcript JSONL (no inline transcript �). */
  transcript_path?: string;
  prompt: string;
  cwd?: string;
}

export interface CcSessionEndEvent {
  hook_event_name: 'SessionEnd';
  session_id: string;
  transcript_path?: string;
  reason?: string;
  cwd?: string;
}

export interface CcStopEvent {
  hook_event_name: 'Stop';
  session_id: string;
  stop_hook_active: boolean;
  /**
   * Path to the session transcript JSONL. CC does NOT send an inline
   * transcript — see nc-plugin-core/src/transcript.ts.
   */
  transcript_path?: string;
  cwd?: string;
}

export interface CcMessage {
  role: 'user' | 'assistant';
  content: string | CcContentBlock[];
}

export interface CcContentBlock {
  type: string;
  text?: string;
}

// ---------------------------------------------------------------------------
// Antigravity CLI hook event shapes (stdin JSON)
// Event names confirmed from binary: PreInvocation / PostInvocation.
// Field names below are best-guess — verify prompt/response field names
// from the first real hook run debug log.
// ---------------------------------------------------------------------------

export interface AntigravityPrePromptEvent {
  hook_event_name: 'PreInvocation';
  session_id?: string;
  prompt: string;
  cwd?: string;
  model?: string;
}

export interface AntigravityPostTurnEvent {
  hook_event_name: 'PostInvocation';
  session_id?: string;
  prompt: string;
  response: string;
  cwd?: string;
}
