#!/usr/bin/env node
/**
 * Claude Code SessionEnd hook — fires on /exit, /clear, logout.
 *
 * Backstop for the session's FINAL turn: every earlier turn is stored by the
 * next UserPromptSubmit (see user-prompt-submit.ts), but the last
 * turn has no next prompt. At session end CC has finished the turn, so a
 * stabilized read gets the complete exchange. Deduped against the UPS store
 * via the shared prompt fingerprint in the plugin session.
 *
 * the stabilized read + network store take multiple seconds, and CC
 * cancels SessionEnd hooks that outlive its /exit grace period ("Hook
 * cancelled" on every NAS /exit — the backstop never ran). Same failure shape
 * as grok's post-hook transcript flush, same fix (see grok-plugin stop.ts):
 * the hook hands the event to a DETACHED worker (itself, --worker) and exits
 * immediately; the worker outlives the CC process and does the real store.
 * Content dedupe stays fingerprint-based, so a double fire is harmless.
 */

import { readFileSync } from 'fs';
import { spawn } from 'child_process';
import {
  loadConfig,
  NcApiClient,
  NcApiError,
  findProjectSlug,
  isHookDisabled,
  readStableTranscriptLines,
  storeLastExchange,
  loadPluginSession,
  savePluginSession,
} from '@nexus-catalyst/nc-plugin-core';
import type { CcSessionEndEvent } from '@nexus-catalyst/nc-plugin-core';

/** The store, run in the detached child — free to take its time. */
async function runWorker(event: CcSessionEndEvent): Promise<void> {
  let config;
  try {
    config = loadConfig();
  } catch {
    return;
  }

  const sessionId = event.session_id ?? 'default';
  const state = loadPluginSession(sessionId);
  const client = new NcApiClient(config);
  const workspace = findProjectSlug(event.cwd ?? process.cwd());

  try {
    const lines = await readStableTranscriptLines(event.transcript_path as string);
    const fp = await storeLastExchange({
      client,
      lines,
      workspace,
      lastStoredFingerprint: state.lastStoredFingerprint,
    });
    if (fp) savePluginSession(sessionId, { ...state, lastStoredFingerprint: fp });
  } catch (err) {
    if (err instanceof NcApiError) {
      process.stderr.write(`[nc-plugin] session-end store failed: ${err.message}\n`);
    }
  }
}

async function main(): Promise<void> {
  // Worker mode: the detached child does the actual store.
  if (process.argv[2] === '--worker') {
    let event: CcSessionEndEvent;
    try {
      event = JSON.parse(process.argv[3] ?? '{}') as CcSessionEndEvent;
    } catch {
      return;
    }
    await runWorker(event);
    return;
  }

  // fd 0 directly — reopening '/dev/stdin' via /proc fails with ENXIO when the
  // host has already closed its write end of the pipe.
  const raw = readFileSync(0, 'utf8').trim();
  if (!raw) process.exit(0);

  let event: CcSessionEndEvent;
  try {
    event = JSON.parse(raw) as CcSessionEndEvent;
  } catch {
    process.exit(0);
  }

  if (isHookDisabled()) process.exit(0);
  if (!event.transcript_path) process.exit(0);

  // Hand the store to a detached worker and return NOW, inside CC's /exit
  // grace period, so the hook is never cancelled mid-store.
  const child = spawn(process.execPath, [__filename, '--worker', JSON.stringify(event)], {
    detached: true,
    stdio: 'ignore',
  });
  child.unref();
  process.exit(0);
}

main().catch((err) => {
  process.stderr.write(`[nc-plugin] unexpected error: ${err}\n`);
  process.exit(0);
});
