import { readFileSync, statSync } from 'fs';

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
export async function readStableTranscriptLines(
  path: string,
  intervalMs = 250,
  maxChecks = 8,
): Promise<TranscriptLine[]> {
  // Sleep first, then compare: "stable" means a full quiet interval passed
  // after the last observed write, so a flush landing shortly after the Stop
  // event still gets picked up.
  let prevSize = -1;
  for (let i = 0; i < maxChecks; i++) {
    await new Promise((r) => setTimeout(r, intervalMs));
    let size: number;
    try {
      size = statSync(path).size;
    } catch {
      return [];
    }
    if (size === prevSize) break;
    prevSize = size;
  }
  return readTranscriptLines(path);
}

/** Parse a CC transcript JSONL file. Returns [] on any read error (fail-open). */
export function readTranscriptLines(path: string): TranscriptLine[] {
  let raw: string;
  try {
    raw = readFileSync(path, 'utf8');
  } catch {
    return [];
  }
  const out: TranscriptLine[] = [];
  for (const line of raw.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      const obj = JSON.parse(trimmed) as TranscriptLine;
      if (obj && (obj.type === 'user' || obj.type === 'assistant')) out.push(obj);
    } catch {
      // skip unparseable lines
    }
  }
  return out;
}

/** Concatenated text blocks of a message's content; '' when there are none. */
export function textOfContent(content: unknown): string {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  return (content as Array<{ type?: string; text?: unknown }>)
    .filter((b) => b && b.type === 'text' && typeof b.text === 'string')
    .map((b) => b.text as string)
    .join('\n');
}

function realUserPromptText(line: TranscriptLine): string {
  if (line.type !== 'user') return '';
  const text = textOfContent(line.message?.content).trim();
  if (!text) return '';
  if (text.startsWith('<system-reminder>')) return '';
  return text;
}

/**
 * The last turn's exchange: the final real user prompt, plus the concatenated
 * text of every assistant message after it (a turn with tool calls spreads its
 * prose across several assistant lines).
 */
export function extractLastExchange(lines: TranscriptLine[]): { prompt: string; response: string } {
  // Walk prompts newest-first and return the latest one that HAS assistant
  // text after it (scoped to the next prompt). CC appends the just-submitted
  // prompt to the transcript BEFORE firing UserPromptSubmit, so the newest
  // prompt usually has no response yet — the completed exchange is the one
  // before it.
  for (let i = lines.length - 1; i >= 0; i--) {
    const prompt = realUserPromptText(lines[i]);
    if (!prompt) continue;

    const parts: string[] = [];
    for (let j = i + 1; j < lines.length; j++) {
      if (realUserPromptText(lines[j])) break;
      if (lines[j].type !== 'assistant') continue;
      const text = textOfContent(lines[j].message?.content).trim();
      if (text) parts.push(text);
    }
    if (parts.length) return { prompt, response: parts.join('\n\n') };
  }
  return { prompt: '', response: '' };
}

/**
 * Role-labeled excerpt of the most recent exchanges, capped at maxChars.
 * Walks backward so the newest messages are always fully included.
 */
export function buildTranscriptWindow(lines: TranscriptLine[], maxChars: number): string {
  const segments: string[] = [];
  let remaining = maxChars;

  for (let i = lines.length - 1; i >= 0 && remaining > 0; i--) {
    const line = lines[i];
    const text = line.type === 'user' ? realUserPromptText(line) : textOfContent(line.message?.content).trim();
    if (!text) continue;
    const role = line.type === 'user' ? 'User' : 'Assistant';
    const clipped = text.slice(0, remaining);
    segments.unshift(`${role}: ${clipped}`);
    remaining -= clipped.length + role.length + 2;
  }

  return segments.join('\n\n');
}
