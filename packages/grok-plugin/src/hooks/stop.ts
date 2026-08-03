#!/usr/bin/env node
/**
 * Grok `stop` hook — fires when a turn ends. Stores the completed exchange.
 *
 * Grok cannot inject context through a hook (verified 2026-07-15: a
 * user_prompt_submit hook fires but its stdout never reaches the model), so
 * recall runs through the NC MCP tools driven by the AGENTS.md rule. Storage,
 * however, is hook-guaranteed here — the stop event carries a real transcript
 * path, so capture never depends on the model remembering to call store_context.
 */

import {
  loadConfig,
  NcApiClient,
  NcApiError,
  findProjectSlug,
  isHookDisabled,
  isDebugEnabled,
  claimOnce,
  readGrokLastExchange,
} from '@nexus-catalyst/nc-plugin-core';
import type { GrokHookEvent } from '@nexus-catalyst/nc-plugin-core';
import * as fs from 'fs';
import { spawn } from 'child_process';

const PROMPT_MAX_CHARS = 2000;
const RESPONSE_SUMMARY_MAX_CHARS = 8000;

function logDebug(msg: string): void {
  if (isDebugEnabled()) {
    try {
      fs.appendFileSync('/tmp/nc-grok-hook.log', msg);
    } catch {
      // ignore
    }
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function readStdin(): Promise<string> {
  return new Promise((resolve) => {
    let data = '';
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', chunk => { data += chunk; });
    process.stdin.on('end', () => resolve(data.trim()));
    process.stdin.on('error', () => resolve(''));
    setTimeout(() => resolve(data.trim()), 3000).unref();
  });
}

/**
 * The store, run in a detached child. Grok only fires `Stop` in headless mode
 * (no SessionEnd), and it flushes updates.jsonl at session teardown — AFTER the
 * Stop hook returns (verified 2026-07-15: even a 3s in-hook poll read an empty
 * tail). So the hook returns immediately to unblock teardown, and this worker
 * outlives it: it waits for the flush, then reads and stores.
 */
async function runWorker(event: GrokHookEvent): Promise<void> {
  if (event.sessionId && event.promptId) {
    if (!claimOnce(`grok-store-${event.sessionId}-${event.promptId}`)) {
      logDebug(`[${new Date().toISOString()}] worker skipped: already stored this turn\n`);
      return;
    }
  }

  let exchange = readGrokLastExchange(event.transcriptPath);
  for (let i = 0; !exchange && i < 40; i++) {
    await sleep(250);
    exchange = readGrokLastExchange(event.transcriptPath);
  }
  if (!exchange) {
    logDebug(`[${new Date().toISOString()}] worker gave up: no complete exchange (~10s)\n`);
    return;
  }

  let config;
  try {
    config = loadConfig();
  } catch {
    return;
  }

  const workspace = findProjectSlug(event.workspaceRoot ?? event.cwd ?? process.cwd());
  try {
    const result = await new NcApiClient(config).store({
      prompt: exchange.prompt.slice(0, PROMPT_MAX_CHARS),
      response_summary: exchange.response.slice(0, RESPONSE_SUMMARY_MAX_CHARS),
      workspace,
      tool: 'grok',
      timestamp: new Date().toISOString(),
    });
    logDebug(`[${new Date().toISOString()}] stored memory ${result.memory_id || '(id n/a)'} workspace=${workspace}\n`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    logDebug(`[${new Date().toISOString()}] worker store failed: ${msg}\n`);
    if (err instanceof NcApiError) {
      process.stderr.write(`[nc-plugin] store failed: ${err.message}\n`);
    }
  }
}

async function main(): Promise<void> {
  // Worker mode: the detached child does the actual store.
  if (process.argv[2] === '--worker') {
    let event: GrokHookEvent = {};
    try {
      event = JSON.parse(process.argv[3] ?? '{}') as GrokHookEvent;
    } catch {
      return;
    }
    await runWorker(event);
    return;
  }

  const raw = await readStdin();
  if (!raw) process.exit(0);

  let event: GrokHookEvent;
  try {
    event = JSON.parse(raw) as GrokHookEvent;
  } catch {
    process.exit(0);
  }

  logDebug(`[${new Date().toISOString()}] stop event: ${raw}\n`);
  if (isHookDisabled()) process.exit(0);

  // Hand the store to a detached worker and return now, so grok can tear down
  // and flush the transcript the worker is waiting to read.
  const child = spawn(process.execPath, [__filename, '--worker', JSON.stringify(event)], {
    detached: true,
    stdio: 'ignore',
  });
  child.unref();
  logDebug(`[${new Date().toISOString()}] spawned detached store worker pid=${child.pid}\n`);
  process.exit(0);
}

main().catch(() => process.exit(0));
