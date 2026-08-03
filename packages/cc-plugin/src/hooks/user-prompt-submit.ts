#!/usr/bin/env node
/**
 * Claude Code UserPromptSubmit hook — fires before every user prompt is processed.
 *
 * Two jobs per firing:
 *   1. Recall: POST to NC /recall, write memories to stdout for context injection.
 *   2. Store the PREVIOUS turn's exchange: CC flushes the transcript
 *      file seconds after Stop fires, so Stop-time reads race the flush. Once
 *      THIS prompt exists, the prior turn is complete in the file by
 *      construction — no race. Runs in parallel with recall, deduped by
 *      prompt fingerprint shared with the SessionEnd hook.
 */

import {
  loadConfig,
  NcApiClient,
  NcApiError,
  findProjectSlug,
  isTrivialQuery,
  capSeenIds,
  isHookDisabled,
  isPersonaSuppressed,
  formatContextBlock,
  loadPluginSession,
  savePluginSession,
  readTranscriptLines,
  storeLastExchange,
} from '@nexus-catalyst/nc-plugin-core';
import type { CcUserPromptSubmitEvent, RecallResponse, PluginSession } from '@nexus-catalyst/nc-plugin-core';
import * as fs from 'fs';
import { dispatchNcCommand } from './nc-commands';

const DEBUG_LOG = process.env.NC_HOOK_DEBUG ? '/tmp/nc-hook-debug.log' : null;

function dbg(msg: string, data?: unknown): void {
  if (!DEBUG_LOG) return;
  const ts = new Date().toISOString();
  const line = data !== undefined
    ? `${ts} ${msg}\n${JSON.stringify(data, null, 2)}\n`
    : `${ts} ${msg}\n`;
  fs.appendFileSync(DEBUG_LOG, line);
}

function readStdin(): Promise<string> {
  return new Promise((resolve) => {
    let data = '';
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', chunk => { data += chunk; });
    process.stdin.on('end', () => resolve(data.trim()));
    process.stdin.on('error', () => resolve(''));
    // Fallback if CC never closes stdin; unref'd so it can't hold the process
    // open after work completes (post-Qdrant-flip it would floor every prompt at 3s).
    setTimeout(() => resolve(data.trim()), 3000).unref();
  });
}

async function main(): Promise<void> {
  const raw = await readStdin();
  if (!raw) process.exit(0);

  let event: CcUserPromptSubmitEvent;
  try {
    event = JSON.parse(raw) as CcUserPromptSubmitEvent;
  } catch {
    process.exit(0);
  }

  // Grok reads ~/.claude/settings.json and fires this hook too, but it does not
  // inject a UserPromptSubmit hook's stdout into the model — so a recall here is
  // wasted work (verified 2026-07-15). Grok is served by the grok-plugin instead
  // (AGENTS.md rule for recall, its own stop hook for store). Detect grok by its
  // camelCase event fields and step aside.
  const grokShaped = event as unknown as { hookEventName?: string; workspaceRoot?: string };
  if (grokShaped.hookEventName || grokShaped.workspaceRoot) process.exit(0);

  const workspace = findProjectSlug(event.cwd ?? process.cwd());
  const query = event.prompt?.trim();
  const sessionId = event.session_id ?? 'default';

  if (!query) process.exit(0);

  // /nc-* slash commands take priority — handle before recall and before
  // trivial-query / disabled checks so they always respond.
  if (query.startsWith('/nc-')) {
    dbg(`[command] detected nc command: ${query.slice(0, 80)}`);
    const output = await dispatchNcCommand(query, event);
    if (output !== null) {
      process.stdout.write(output);
      process.exit(0);
    }
    // null means unrecognised — fall through to normal recall (shouldn't happen
    // since dispatcher handles unknown commands, but belt+suspenders)
  }

  if (isHookDisabled()) process.exit(0);

  let config;
  try {
    config = loadConfig();
  } catch {
    process.exit(0);
  }

  const state = loadPluginSession(sessionId);
  dbg(`[session] id=${sessionId} turn=${state.turn} seenIds=${state.seenIds.length}`);

  const client = new NcApiClient(config);

  // Kick off the previous-turn store immediately so it overlaps recall.
  const storePromise: Promise<string | undefined> = event.transcript_path
    ? storeLastExchange({
        client,
        lines: readTranscriptLines(event.transcript_path),
        workspace,
        lastStoredFingerprint: state.lastStoredFingerprint,
      }).catch((err) => {
        dbg(`[store-prev] failed: ${err}`);
        return undefined;
      })
    : Promise.resolve(undefined);

  const persist = (patch: Partial<PluginSession>, fp: string | undefined): void => {
    savePluginSession(sessionId, {
      ...state,
      ...patch,
      lastStoredFingerprint: fp ?? state.lastStoredFingerprint,
    });
  };

  if (isTrivialQuery(query)) {
    persist({}, await storePromise);
    process.exit(0);
  }

  // On session start, always request 3 recent workspace memories as a
  // "where were we" briefing prepended to semantic results.
  const isSessionStart = state.turn === 0;
  const includeRecent = isSessionStart ? 3 : 0;

  let result: RecallResponse;
  try {
    dbg(`[recall] query length=${query.length} exclude_ids=${state.seenIds.length} include_recent=${includeRecent}`);
    const t0 = Date.now();

    result = await client.recall({
      query,
      workspace,
      tool: 'claude-code',
      max_results: config.maxResults,
      exclude_ids: state.seenIds.length > 0 ? state.seenIds : undefined,
      include_recent_count: includeRecent > 0 ? includeRecent : undefined,
    });

    dbg(`[recall] completed in ${Date.now() - t0}ms memories=${result.memories?.length ?? 0}`);
  } catch (err) {
    if (err instanceof NcApiError) {
      process.stderr.write(`[nc-plugin] recall failed: ${err.message}\n`);
      dbg(`[recall] NcApiError: ${err.message} status=${err.statusCode}`);
    }
    persist({}, await storePromise);
    process.exit(0);
  }

  const storedFp = await storePromise;

  if (!result.ok || result.skipped || !result.memories?.length) {
    dbg(`[recall] skipped: ok=${result.ok} skipped=${result.skipped} memories=${result.memories?.length ?? 0}`);
    persist({}, storedFp);
    process.exit(0);
  }

  const personaName = result.persona_name;
  const personaHint = result.persona_hint;
  const injectRole = !isPersonaSuppressed() && (state.turn === 0 || personaName !== state.lastPersona);

  const block = formatContextBlock(result.memories, personaHint, personaName, injectRole);
  dbg(`[recall] injecting ${result.memories.length} memories injectRole=${injectRole} persona=${personaName ?? 'none'}`);

  const newIds = result.memories.map(m => m.id).filter(Boolean) as string[];
  persist(
    {
      seenIds: capSeenIds([...new Set([...state.seenIds, ...newIds])]),
      lastPersona: personaName ?? state.lastPersona,
      turn: state.turn + 1,
      startedAt: state.startedAt,
    },
    storedFp,
  );

  process.stdout.write(block);
  process.exit(0);
}

main().catch((err) => {
  process.stderr.write(`[nc-plugin] unexpected error: ${err}\n`);
  process.exit(0);
});
