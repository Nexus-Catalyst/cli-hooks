#!/usr/bin/env node
/**
 * Antigravity PreInvocation hook — fires before the model processes each turn.
 *
 * agy does not hand the hook the prompt, but it does hand it the invocation args
 * (conversationId, transcriptPath, workspacePaths) and it has already written the
 * prompt to the transcript. So this recalls against what the user actually asked,
 * every turn, excluding memories already injected this session — the same
 * contract as the Claude Code plugin.
 *
 * stdout from this hook is injected into the model's context window.
 */

import {
  loadConfig,
  NcApiClient,
  NcApiError,
  findProjectSlug,
  formatContextBlock,
  loadPluginSession,
  savePluginSession,
  claimOnce,
  isDebugEnabled,
  isHookDisabled,
  isPersonaSuppressed,
  isTrivialQuery,
  formatSurfaceSignals,
  resolveWorkspacePath,
  agyTurnKey,
  detectAgySurface,
  readAgyPrompt,
  exchangeFingerprint,
  capSeenIds,
} from '@nexus-catalyst/nc-plugin-core';
import type { RecallResponse, AgyHookArgs } from '@nexus-catalyst/nc-plugin-core';
import * as fs from 'fs';

/** Recent-memory briefing prepended to the semantic results on session start. */
const SESSION_START_RECENT_COUNT = 5;

function logDebug(msg: string): void {
  if (isDebugEnabled()) {
    try {
      fs.appendFileSync('/tmp/nc-agy-hook.log', msg);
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
    // Fallback if agy never closes stdin; unref'd so the pending timer can't
    // hold the process alive for the full 3s after work completes.
    setTimeout(() => resolve(data.trim()), 3000).unref();
  });
}

async function main(): Promise<void> {
  logDebug(
    `[${new Date().toISOString()}] Hook main started. ppid=${process.ppid} pid=${process.pid}\n` +
    `    surface_signals:\n${formatSurfaceSignals()}\n`
  );

  if (isHookDisabled()) {
    process.exit(0);
  }

  const rawStdin = await readStdin();
  logDebug(`    raw_stdin: ${rawStdin}\n`);

  let args: AgyHookArgs = {};
  try {
    args = JSON.parse(rawStdin || '{}') as AgyHookArgs;
  } catch {
    // agy sent something unparseable — fall through to env/cwd resolution
  }

  // agy sends the user's project in workspacePaths. Never trust cwd here: a
  // plugin-scope hook runs with cwd set to the plugin's own install dir, which
  // scoped every CLI memory to "nc-nexus-catalyst" in earlier versions.
  const workspace = findProjectSlug(resolveWorkspacePath(args.workspacePaths));
  const tool = detectAgySurface(args);

  // A machine with both the IDE (project-scope .agents/hooks.json) and the CLI
  // (plugin-scope hooks.json) registered runs both copies for the same turn.
  // One recall per turn, whichever copy gets there first.
  const turnKey = agyTurnKey(args);
  if (turnKey && !claimOnce(`agy-recall-${turnKey}`)) {
    logDebug(`[${new Date().toISOString()}] hook skipped: another hook copy already recalled this turn\n`);
    process.exit(0);
  }

  // conversationId is the only id stable across the turns of one session: agy
  // spawns a fresh `sh` per turn, so a PID-keyed session looked new every turn.
  const sessionId = `agy-${args.conversationId ?? process.ppid ?? process.pid}`;

  let config;
  try {
    config = loadConfig();
  } catch {
    process.exit(0);
  }

  const stored = loadPluginSession(sessionId);

  // The IDE starts a new chat but keeps the same conversationId, so the id alone
  // can't tell us a session ended. agy's invocationNum counts up within a chat and
  // restarts on a new one — a drop is the signal, and the session starts over
  // (fresh briefing, no stale exclusions).
  const invocationNum = args.invocationNum;
  const isNewChat =
    invocationNum !== undefined &&
    stored.lastInvocationNum !== undefined &&
    invocationNum < stored.lastInvocationNum;
  const state = isNewChat
    ? { seenIds: [], lastPersona: undefined, turn: 0, startedAt: Date.now() }
    : stored;
  if (isNewChat) {
    logDebug(`[${new Date().toISOString()}] new chat detected (invocationNum ${stored.lastInvocationNum} -> ${invocationNum}); session reset\n`);
  }

  // Recall on what the user actually asked. Falls back to the workspace name only
  // when the prompt can't be read, which at worst reproduces the old behavior.
  const prompt = readAgyPrompt(args.transcriptPath);
  const query = prompt || workspace;
  const fingerprint = prompt ? exchangeFingerprint(prompt) : undefined;

  logDebug(
    `[${new Date().toISOString()}] session=${sessionId} turn=${state.turn} ` +
    `seen=${state.seenIds.length} tool=${tool} inv=${invocationNum ?? '?'} ` +
    `query_len=${query.length} from_prompt=${Boolean(prompt)}\n`
  );

  const persist = (patch: Partial<typeof state>): void => {
    savePluginSession(sessionId, {
      ...state,
      ...patch,
      lastInvocationNum: invocationNum ?? state.lastInvocationNum,
    });
  };

  // agy re-invokes the model after tool calls and fires PreInvocation each time.
  // The prompt has not changed, so neither has the answer to "what is relevant" —
  // recalling again would only inject ever-less-relevant memories.
  if (fingerprint && fingerprint === state.lastRecalledFingerprint) {
    persist({});
    logDebug(`[${new Date().toISOString()}] hook skipped: already recalled for this prompt (agy re-invocation)\n`);
    process.exit(0);
  }

  if (prompt && isTrivialQuery(prompt)) {
    persist({ turn: state.turn + 1, lastRecalledFingerprint: fingerprint });
    logDebug(`[${new Date().toISOString()}] hook skipped: trivial prompt, no recall round-trip\n`);
    process.exit(0);
  }

  // The "where were we" briefing only makes sense once, at session start.
  const isSessionStart = state.turn === 0;
  const api = new NcApiClient(config);

  let result: RecallResponse;
  try {
    result = await api.recall({
      query,
      workspace,
      tool,
      max_results: config.maxResults,
      // Memories already in the model's context — the server sends replacements
      // rather than repeating them, so every turn adds something new.
      exclude_ids: state.seenIds.length > 0 ? state.seenIds : undefined,
      include_recent_count: isSessionStart ? SESSION_START_RECENT_COUNT : undefined,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    logDebug(`[${new Date().toISOString()}] recall API call failed: ${msg}\n`);
    if (err instanceof NcApiError) {
      process.stderr.write(`[nc-plugin] recall failed: ${err.message}\n`);
    }
    process.exit(0);
  }

  if (!result.ok || result.skipped || !result.memories?.length) {
    persist({ turn: state.turn + 1, lastRecalledFingerprint: fingerprint });
    logDebug(
      `[${new Date().toISOString()}] recall skipped or empty: ok=${result.ok}, skipped=${result.skipped}, memories=${result.memories?.length ?? 0}, error=${result.error ?? 'none'}\n`
    );
    process.exit(0);
  }

  const personaName = result.persona_name;
  const injectRole = !isPersonaSuppressed() && (isSessionStart || personaName !== state.lastPersona);
  const block = formatContextBlock(result.memories, result.persona_hint, personaName, injectRole);

  const newIds = result.memories.map(m => m.id).filter(Boolean) as string[];
  persist({
    seenIds: capSeenIds([...new Set([...state.seenIds, ...newIds])]),
    lastPersona: personaName ?? state.lastPersona,
    turn: state.turn + 1,
    lastRecalledFingerprint: fingerprint,
  });

  logDebug(
    `[${new Date().toISOString()}] stdout_injection workspace=${workspace} ` +
    `memories=${result.memories.length} injectRole=${injectRole}\n`
  );
  for (const m of result.memories) {
    const snippet = m.content.length > 100
      ? m.content.slice(0, 100).replace(/\r?\n/g, ' ') + '...'
      : m.content.replace(/\r?\n/g, ' ');
    logDebug(`  - ${m.id}: "${snippet}"\n`);
  }

  process.stdout.write(JSON.stringify({
    inject_steps: [
      { system_message: { system_message: block } },
    ],
  }));
}

main().catch((err) => {
  process.stderr.write(`[nc-plugin] unexpected error: ${err}\n`);
  process.exit(0);
});
