import { createHash } from 'crypto';
import { NcApiClient } from './client';
import { extractLastExchange, TranscriptLine } from './transcript';

const PROMPT_MAX_CHARS = 2000;
const RESPONSE_MAX_CHARS = 8000;

/** Stable identity for an exchange, keyed on the user prompt text. */
export function exchangeFingerprint(prompt: string): string {
  return createHash('sha256').update(prompt).digest('hex').slice(0, 16);
}

/**
 * Store the last complete exchange found in `lines`, deduped by prompt
 * fingerprint so UserPromptSubmit(N+1) and SessionEnd never double-store the
 * same turn (Stop-time transcript reads race CC's flush, so storage
 * happens at the next event instead, when the prior turn is complete by
 * construction).
 *
 * Returns the new fingerprint when a store happened, undefined otherwise.
 */
export async function storeLastExchange(opts: {
  client: NcApiClient;
  lines: TranscriptLine[];
  workspace: string;
  lastStoredFingerprint?: string;
}): Promise<string | undefined> {
  const { prompt, response } = extractLastExchange(opts.lines);
  if (!prompt || !response) return undefined;

  const fp = exchangeFingerprint(prompt);
  if (fp === opts.lastStoredFingerprint) return undefined;

  await opts.client.store({
    prompt: prompt.slice(0, PROMPT_MAX_CHARS),
    response_summary: response.slice(0, RESPONSE_MAX_CHARS),
    workspace: opts.workspace,
    tool: 'claude-code',
    timestamp: new Date().toISOString(),
  });
  return fp;
}
