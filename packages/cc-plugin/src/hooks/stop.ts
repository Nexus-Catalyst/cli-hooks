#!/usr/bin/env node
/**
 * Claude Code Stop hook — fires after each turn completes.
 *
 * Reads the session transcript from `transcript_path` (CC does NOT deliver an
 * inline transcript �), extracts the last user prompt and the turn's
 * assistant text, and stores them as a memory in NC.
 */

import { readFileSync } from 'fs';
import {
  loadConfig,
  NcApiClient,
  NcApiError,
  findProjectSlug,
  isHookDisabled,
  readStableTranscriptLines,
  extractLastExchange,
} from '@nexus-catalyst/nc-plugin-core';
import type { CcStopEvent } from '@nexus-catalyst/nc-plugin-core';

const RESPONSE_SUMMARY_MAX_CHARS = 8000;

async function main(): Promise<void> {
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

  if (isHookDisabled()) process.exit(0);
  if (!event.transcript_path) process.exit(0);

  // Wait for CC to finish flushing the turn before parsing (see core transcript.ts)
  const lines = await readStableTranscriptLines(event.transcript_path);
  const { prompt, response } = extractLastExchange(lines);

  if (!prompt || !response) process.exit(0);

  let config;
  try {
    config = loadConfig();
  } catch {
    process.exit(0);
  }

  const client = new NcApiClient(config);
  const workspace = findProjectSlug(event.cwd ?? process.cwd());

  try {
    await client.store({
      prompt: prompt.slice(0, 2000),
      response_summary: response.slice(0, RESPONSE_SUMMARY_MAX_CHARS),
      workspace,
      tool: 'claude-code',
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    if (err instanceof NcApiError) {
      process.stderr.write(`[nc-plugin] store failed: ${err.message}\n`);
    }
    process.exit(0);
  }
}

main().catch((err) => {
  process.stderr.write(`[nc-plugin] unexpected error: ${err}\n`);
  process.exit(0);
});
