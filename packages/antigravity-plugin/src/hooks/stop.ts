#!/usr/bin/env node
/**
 * Antigravity PostInvocation hook — fires after the model completes each turn.
 *
 * Reads the turn just completed from the session transcript and stores it.
 */

import {
  loadConfig,
  NcApiClient,
  NcApiError,
  findProjectSlug,
  isHookDisabled,
  isDebugEnabled,
  claimOnce,
  formatSurfaceSignals,
  resolveWorkspacePath,
  agyTurnKey,
  detectAgySurface,
  readAgyLastExchange,
} from '@nexus-catalyst/nc-plugin-core';
import type { AgyHookArgs } from '@nexus-catalyst/nc-plugin-core';
import * as fs from 'fs';

const PROMPT_MAX_CHARS = 2000;
const RESPONSE_SUMMARY_MAX_CHARS = 8000;

function logDebug(msg: string): void {
  if (isDebugEnabled()) {
    try {
      fs.appendFileSync('/tmp/nc-agy-hook-stop.log', msg);
    } catch {
      // ignore
    }
  }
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

async function main(): Promise<void> {
  const raw = await readStdin();
  if (!raw) {
    logDebug(`[${new Date().toISOString()}] stop hook skipped: empty stdin\n`);
    process.exit(0);
  }

  logDebug(
    `[${new Date().toISOString()}] stop hook invoked\n` +
    `    surface_signals:\n${formatSurfaceSignals()}\n`
  );

  let args: AgyHookArgs;
  try {
    args = JSON.parse(raw) as AgyHookArgs;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    logDebug(`[${new Date().toISOString()}] stop hook failed: stdin JSON parse error: ${msg}\nRaw input: ${raw}\n`);
    process.exit(0);
  }

  logDebug(`    stdin_args: ${JSON.stringify(args)}\n`);

  if (isHookDisabled()) {
    logDebug(`[${new Date().toISOString()}] stop hook skipped: hook disabled via NC_HOOK_DISABLE\n`);
    process.exit(0);
  }

  // Both the project-scope (IDE) and plugin-scope (CLI) copies of this hook fire
  // for the same turn on a machine that has both installed — store it once.
  // Claimed after the disable check so a disabled copy can't consume the claim.
  const turnKey = agyTurnKey(args);
  if (turnKey && !claimOnce(`agy-store-${turnKey}`)) {
    logDebug(`[${new Date().toISOString()}] stop hook skipped: another hook copy already stored this turn\n`);
    process.exit(0);
  }

  const exchange = readAgyLastExchange(args.transcriptPath);
  if (!exchange) {
    logDebug(`[${new Date().toISOString()}] stop hook skipped: no complete exchange in transcript (intermediate step, or nothing to store)\n`);
    process.exit(0);
  }

  let config;
  try {
    config = loadConfig();
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    logDebug(`[${new Date().toISOString()}] stop hook failed: could not load config: ${msg}\n`);
    process.exit(0);
  }

  const workspace = findProjectSlug(resolveWorkspacePath(args.workspacePaths));

  try {
    const storeResult = await new NcApiClient(config).store({
      prompt: exchange.prompt.slice(0, PROMPT_MAX_CHARS),
      response_summary: exchange.response.slice(0, RESPONSE_SUMMARY_MAX_CHARS),
      workspace,
      tool: detectAgySurface(args),
      timestamp: new Date().toISOString(),
    });

    const snippet = (s: string) =>
      (s.length > 100 ? s.slice(0, 100) + '...' : s).replace(/\r?\n/g, ' ');

    logDebug(
      `[${new Date().toISOString()}] successfully stored memory for workspace=${workspace}\n` +
      `  - Memory ID: ${storeResult.memory_id}\n` +
      `  - Prompt: "${snippet(exchange.prompt)}"\n` +
      `  - Response: "${snippet(exchange.response)}"\n`
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    logDebug(`[${new Date().toISOString()}] stop hook failed: client.store API call error: ${msg}\n`);
    if (err instanceof NcApiError) {
      process.stderr.write(`[nc-plugin] store failed: ${err.message}\n`);
    }
    process.exit(0);
  }
}

main().catch(() => process.exit(0));
