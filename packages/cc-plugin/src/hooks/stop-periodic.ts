#!/usr/bin/env node
/**
 * Claude Code Stop hook (periodic) — fires after each turn completes.
 *
 * Every NC_SUMMARY_EVERY_N_TURNS (default 10) turns, calls Anthropic Haiku to
 * summarize the recent transcript window and stores it as a durable NC memory.
 * This is additive alongside stop.ts (per-turn verbatim store). It provides
 * higher-quality, compressed summaries at lower frequency.
 *
 * Turn state persists in /tmp/nc-turn-<session_id>.json (ephemeral across
 * machine reboots — by design; summaries should reflect active sessions).
 *
 * Config env vars:
 *   NC_SUMMARY_ENABLED          default "true"; set "false" to disable entirely
 *   NC_SUMMARY_EVERY_N_TURNS    default 10
 *   NC_HAIKU_MODEL              default "claude-haiku-4-5"
 *   ANTHROPIC_API_KEY           required for Haiku call (no fallback)
 */

import { readFileSync, writeFileSync, existsSync } from 'fs';
import {
  loadConfig,
  NcApiClient,
  NcApiError,
  findProjectSlug,
  isHookDisabled,
  readStableTranscriptLines,
  buildTranscriptWindow,
} from '@nexus-catalyst/nc-plugin-core';
import type { CcStopEvent } from '@nexus-catalyst/nc-plugin-core';

// ---------------------------------------------------------------------------
// Constants / config
// ---------------------------------------------------------------------------

const DEFAULT_MODEL = 'claude-haiku-4-5';
const DEFAULT_EVERY_N = 10;
/** Max chars of transcript to feed into Haiku (~12k chars ≈ ~3k tokens) */
const TRANSCRIPT_WINDOW_CHARS = 12_000;
/** Max chars for the Haiku-generated summary stored as a memory */
const SUMMARY_MAX_CHARS = 2000;
const ANTHROPIC_API_URL = 'https://api.anthropic.com/v1/messages';
const ANTHROPIC_API_TIMEOUT_MS = 30_000;

// ---------------------------------------------------------------------------
// Turn-counter state (lives in /tmp, ephemeral)
// ---------------------------------------------------------------------------

interface TurnState {
  turn: number;
}

function turnStatePath(sessionId: string): string {
  const safe = sessionId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80);
  return `/tmp/nc-turn-${safe}.json`;
}

function loadTurnState(sessionId: string): TurnState {
  const p = turnStatePath(sessionId);
  try {
    if (existsSync(p)) {
      return JSON.parse(readFileSync(p, 'utf8')) as TurnState;
    }
  } catch {
    // Corrupt file — start fresh
  }
  return { turn: 0 };
}

function saveTurnState(sessionId: string, state: TurnState): void {
  try {
    writeFileSync(turnStatePath(sessionId), JSON.stringify(state), 'utf8');
  } catch {
    // Non-fatal — worst case we summarize one turn early/late
  }
}

// ---------------------------------------------------------------------------
// Haiku summarization call
// ---------------------------------------------------------------------------

interface AnthropicMessageRequest {
  model: string;
  max_tokens: number;
  system: string;
  messages: Array<{ role: 'user'; content: string }>;
}

interface AnthropicMessageResponse {
  content: Array<{ type: string; text?: string }>;
}

async function summarizeWithHaiku(
  model: string,
  apiKey: string,
  transcriptExcerpt: string,
  workspace: string,
): Promise<string> {
  const systemPrompt = [
    `You are a precise session summarizer for the Nexus-Catalyst memory system.`,
    `Workspace: ${workspace}`,
    ``,
    `Produce a dense, factual summary of the conversation excerpt below.`,
    `Focus on: decisions made, code/files changed, problems solved, open TODOs, and key facts.`,
    `Omit pleasantries. Use bullet points. Maximum ${SUMMARY_MAX_CHARS} characters.`,
  ].join('\n');

  const userMessage = `Summarize this conversation excerpt for long-term memory storage:\n\n${transcriptExcerpt}`;

  const body: AnthropicMessageRequest = {
    model,
    max_tokens: 600,
    system: systemPrompt,
    messages: [{ role: 'user', content: userMessage }],
  };

  let res: Response;
  try {
    res = await fetch(ANTHROPIC_API_URL, {
      method: 'POST',
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(ANTHROPIC_API_TIMEOUT_MS),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`Haiku API unreachable: ${msg}`);
  }

  if (!res.ok) {
    let detail = '';
    try {
      const json = await res.json() as { error?: { message?: string } };
      detail = json.error?.message ?? '';
    } catch {
      // ignore
    }
    throw new Error(`Haiku API ${res.status}: ${detail || res.statusText}`);
  }

  const data = await res.json() as AnthropicMessageResponse;
  const text = data.content
    ?.filter((b) => b.type === 'text' && typeof b.text === 'string')
    .map((b) => b.text!)
    .join('\n')
    .trim();

  if (!text) throw new Error('Haiku returned empty content');
  return text.slice(0, SUMMARY_MAX_CHARS);
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

async function main(): Promise<void> {
  // --- Parse config flags early so we can bail cheaply ---
  const summaryEnabled = (process.env.NC_SUMMARY_ENABLED ?? 'true').trim().toLowerCase() !== 'false';
  if (!summaryEnabled) process.exit(0);
  if (isHookDisabled()) process.exit(0);

  const everyN = Math.max(1, parseInt(process.env.NC_SUMMARY_EVERY_N_TURNS ?? String(DEFAULT_EVERY_N), 10) || DEFAULT_EVERY_N);
  const model = (process.env.NC_HAIKU_MODEL ?? DEFAULT_MODEL).trim();

  const anthropicKey = process.env.ANTHROPIC_API_KEY?.trim();
  if (!anthropicKey) {
    // No key → silently skip (don't block the turn)
    process.exit(0);
  }

  // --- Read stdin ---
  // fd 0 directly — reopening '/dev/stdin' via /proc fails with ENXIO when the
  // host has already closed its write end of the pipe.
  const raw = readFileSync(0, 'utf8').trim();
  if (!raw) process.exit(0);

  let event: CcStopEvent;
  try {
    event = JSON.parse(raw) as CcStopEvent;
  } catch {
    process.exit(0);
  }

  const sessionId = event.session_id ?? 'default';

  // --- Increment turn counter ---
  const state = loadTurnState(sessionId);
  const newTurn = state.turn + 1;
  saveTurnState(sessionId, { turn: newTurn });

  // --- Check if it's a summary turn ---
  if (newTurn % everyN !== 0) {
    process.exit(0);
  }

  // --- Build transcript excerpt from transcript_path (CC sends no inline transcript �) ---
  if (!event.transcript_path) process.exit(0);
  const lines = await readStableTranscriptLines(event.transcript_path);
  if (lines.length === 0) process.exit(0);

  const excerpt = buildTranscriptWindow(lines, TRANSCRIPT_WINDOW_CHARS);
  if (!excerpt.trim()) process.exit(0);

  // --- Load NC config ---
  let config;
  try {
    config = loadConfig();
  } catch {
    process.exit(0);
  }

  const workspace = findProjectSlug(event.cwd ?? process.cwd());

  // --- Summarize via Haiku ---
  let summary: string;
  try {
    summary = await summarizeWithHaiku(model, anthropicKey, excerpt, workspace);
  } catch (err) {
    process.stderr.write(`[nc-plugin/periodic] haiku summarize failed: ${err}\n`);
    process.exit(0);
  }

  // --- Store summary as NC memory ---
  const client = new NcApiClient(config);
  try {
    await client.store({
      prompt: `[Periodic summary at turn ${newTurn}] ${workspace}`,
      response_summary: summary,
      workspace,
      tool: 'claude-code',
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    if (err instanceof NcApiError) {
      process.stderr.write(`[nc-plugin/periodic] store failed: ${err.message}\n`);
    }
    process.exit(0);
  }
}

main().catch((err) => {
  process.stderr.write(`[nc-plugin/periodic] unexpected error: ${err}\n`);
  process.exit(0);
});
