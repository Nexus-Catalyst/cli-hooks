import { existsSync, readFileSync } from 'fs';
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

interface AgyTranscriptLine {
  type: string;
  content?: string;
  tool_calls?: unknown[];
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
export function detectAgySurface(args: AgyHookArgs): SupportedTool {
  const paths = `${args.artifactDirectoryPath ?? ''} ${args.transcriptPath ?? ''}`;
  return paths.includes('antigravity-ide') ? 'antigravity-ide' : 'antigravity';
}

function parseAgyLines(transcriptPath: string): AgyTranscriptLine[] {
  if (!existsSync(transcriptPath)) return [];
  try {
    return readFileSync(transcriptPath, 'utf8')
      .split('\n')
      .flatMap(line => {
        const trimmed = line.trim();
        if (!trimmed) return [];
        try {
          return [JSON.parse(trimmed) as AgyTranscriptLine];
        } catch {
          return [];
        }
      });
  } catch {
    return [];
  }
}

/**
 * The user's prompt for the turn now starting.
 *
 * agy does not pass the prompt to PreInvocation, but it has already appended it
 * to the transcript by the time the hook runs — so the hook can recall against
 * what the user actually asked instead of a stand-in like the workspace name.
 * agy wraps it in <USER_REQUEST> and appends metadata blocks; both are stripped.
 */
export function readAgyPrompt(transcriptPath: string | undefined): string {
  if (!transcriptPath) return '';
  const lines = parseAgyLines(transcriptPath);
  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i];
    if (line.type !== 'USER_INPUT' || !line.content) continue;
    const match = line.content.match(/<USER_REQUEST>([\s\S]*?)<\/USER_REQUEST>/);
    return (match ? match[1] : line.content).trim();
  }
  return '';
}

/**
 * The turn agy just completed: the last user prompt, plus the final assistant
 * response. A PLANNER_RESPONSE carrying tool_calls is an intermediate step
 * rather than the answer, so it is not a turn worth storing.
 */
export function readAgyLastExchange(
  transcriptPath: string | undefined,
): { prompt: string; response: string } | undefined {
  if (!transcriptPath) return undefined;
  const lines = parseAgyLines(transcriptPath);

  let response: string | undefined;
  for (let i = lines.length - 1; i >= 0; i--) {
    if (lines[i].type !== 'PLANNER_RESPONSE') continue;
    const last = lines[i];
    if (!last.content) return undefined;
    if (last.tool_calls && last.tool_calls.length > 0) return undefined;
    response = last.content;
    break;
  }
  if (!response) return undefined;

  const prompt = readAgyPrompt(transcriptPath);
  if (!prompt) return undefined;

  return { prompt, response };
}
