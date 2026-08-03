import { existsSync, readFileSync } from 'fs';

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

interface GrokUpdate {
  sessionUpdate?: string;
  content?: { type?: string; text?: string };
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
export function readGrokLastExchange(
  transcriptPath: string | undefined,
): { prompt: string; response: string } | undefined {
  if (!transcriptPath || !existsSync(transcriptPath)) return undefined;

  let raw: string;
  try {
    raw = readFileSync(transcriptPath, 'utf8');
  } catch {
    return undefined;
  }

  let prompt = '';
  let promptSeen = false;
  const responseParts: string[] = [];

  for (const line of raw.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    let update: GrokUpdate | undefined;
    try {
      update = (JSON.parse(trimmed) as { params?: { update?: GrokUpdate } }).params?.update;
    } catch {
      continue;
    }
    if (!update) continue;

    const text = update.content?.text ?? '';
    if (update.sessionUpdate === 'user_message_chunk') {
      // A new prompt after a response means a new turn — reset what we collected.
      if (responseParts.length > 0) {
        prompt = text;
        responseParts.length = 0;
      } else {
        prompt += text;
      }
      promptSeen = true;
    } else if (update.sessionUpdate === 'agent_message_chunk' && promptSeen) {
      responseParts.push(text);
    }
  }

  const response = responseParts.join('').trim();
  prompt = prompt.trim();
  if (!prompt || !response) return undefined;
  return { prompt, response };
}
