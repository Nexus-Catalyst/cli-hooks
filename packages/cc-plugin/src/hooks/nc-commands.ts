/**
 * /nc-* slash command handler for the UserPromptSubmit hook.
 *
 * Invoked when the user prompt starts with "/nc-". Returns a string block to
 * write to stdout (CC injects it as context), or null if the command is
 * unrecognised (caller should fall through to normal recall).
 *
 * Registry: add a new command by adding one entry to COMMANDS below.
 * Each command receives a parsed CommandContext and returns Promise<string>.
 */

import {
  loadConfig,
  NcApiClient,
  NcApiError,
  findProjectSlug,
  loadPluginSession,
} from '@nexus-catalyst/nc-plugin-core';
import type { CcUserPromptSubmitEvent, RecallResponse } from '@nexus-catalyst/nc-plugin-core';
import { existsSync, readFileSync } from 'fs';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface CommandContext {
  event: CcUserPromptSubmitEvent;
  /** The full /nc-xxx portion including any trailing args */
  rawCommand: string;
  /** argv[0] = "nc-xxx", argv[1..] = space-split args */
  argv: string[];
  workspace: string;
  sessionId: string;
}

type CommandHandler = (ctx: CommandContext) => Promise<string>;

interface CommandDef {
  description: string;
  usage: string;
  handler: CommandHandler;
}

// ---------------------------------------------------------------------------
// Individual command implementations
// ---------------------------------------------------------------------------

async function handleRecall(ctx: CommandContext): Promise<string> {
  // /nc-recall [optional query override]
  const query = ctx.argv.slice(1).join(' ').trim() || ctx.event.prompt;

  let config;
  try {
    config = loadConfig();
  } catch (err) {
    return ncBlock(`[nc-recall] Config error: ${err}\nSet NC_PLUGIN_API_KEY first.`);
  }

  const client = new NcApiClient(config);
  const state = loadPluginSession(ctx.sessionId);

  let result: RecallResponse;
  try {
    result = await client.recall({
      query,
      workspace: ctx.workspace,
      tool: 'claude-code',
      max_results: config.maxResults,
      // Force-recall: do NOT exclude seenIds so user gets fresh results on demand
      include_recent_count: 3,
    });
  } catch (err) {
    const msg = err instanceof NcApiError ? err.message : String(err);
    return ncBlock(`[nc-recall] Recall failed: ${msg}`);
  }

  if (!result.ok || result.skipped) {
    return ncBlock(`[nc-recall] No memories returned (skipped=${result.skipped}).`);
  }

  const memories = result.memories ?? [];
  if (memories.length === 0) {
    return ncBlock('[nc-recall] No relevant memories found.');
  }

  const lines = [`[nc-recall] ${memories.length} memories (forced recall):`];
  for (const mem of memories) {
    const id = mem.id ? `[${mem.id.slice(0, 8)}] ` : '';
    lines.push(`  - ${id}${mem.content.trim()}`);
  }
  lines.push('');
  lines.push(`→ Query used: "${query.slice(0, 120)}"`);
  lines.push(`→ Workspace: ${ctx.workspace}`);
  lines.push(`→ Session turn: ${state.turn}`);
  return ncBlock(lines.join('\n'));
}

async function handleStore(ctx: CommandContext): Promise<string> {
  // /nc-store <text to store as memory>
  const text = ctx.argv.slice(1).join(' ').trim();
  if (!text) {
    return ncBlock('[nc-store] Usage: /nc-store <text to store as memory>\nNo text provided.');
  }

  let config;
  try {
    config = loadConfig();
  } catch (err) {
    return ncBlock(`[nc-store] Config error: ${err}\nSet NC_PLUGIN_API_KEY first.`);
  }

  const client = new NcApiClient(config);
  try {
    const resp = await client.store({
      prompt: `[Manual store via /nc-store]`,
      response_summary: text.slice(0, 2000),
      workspace: ctx.workspace,
      tool: 'claude-code',
      timestamp: new Date().toISOString(),
    });
    return ncBlock(
      `[nc-store] Memory stored successfully.\n` +
      `  ID: ${resp.memory_id ?? '(unknown)'}\n` +
      `  Workspace: ${ctx.workspace}\n` +
      `  Content: "${text.slice(0, 120)}${text.length > 120 ? '…' : ''}"`
    );
  } catch (err) {
    const msg = err instanceof NcApiError ? err.message : String(err);
    return ncBlock(`[nc-store] Store failed: ${msg}`);
  }
}

async function handleStatus(ctx: CommandContext): Promise<string> {
  const state = loadPluginSession(ctx.sessionId);

  // Turn counter from /tmp (periodic hook)
  let periodicTurn: number | null = null;
  const safe = ctx.sessionId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80);
  const turnPath = `/tmp/nc-turn-${safe}.json`;
  try {
    if (existsSync(turnPath)) {
      const ts = JSON.parse(readFileSync(turnPath, 'utf8')) as { turn?: number };
      periodicTurn = ts.turn ?? null;
    }
  } catch {
    // Non-fatal
  }

  // Config status
  let configOk = false;
  let baseUrl = '(unknown)';
  let maxResults = '(unknown)';
  try {
    const cfg = loadConfig();
    configOk = true;
    baseUrl = cfg.baseUrl;
    maxResults = String(cfg.maxResults);
  } catch {
    // config not set
  }

  const everyN = parseInt(process.env.NC_SUMMARY_EVERY_N_TURNS ?? '10', 10) || 10;
  const summaryEnabled = (process.env.NC_SUMMARY_ENABLED ?? 'true').trim().toLowerCase() !== 'false';
  const hasAnthropicKey = !!process.env.ANTHROPIC_API_KEY?.trim();

  const lines = [
    '[nc-status] Nexus-Catalyst Plugin Status',
    '',
    `  Session ID:        ${ctx.sessionId}`,
    `  Workspace:         ${ctx.workspace}`,
    `  Session turn:      ${state.turn}`,
    `  Seen memory IDs:   ${state.seenIds.length}`,
    `  Last persona:      ${state.lastPersona ?? '(none)'}`,
    `  Session age:       ${Math.round((Date.now() - state.startedAt) / 60000)}m`,
    '',
    `  NC API configured: ${configOk ? 'yes' : 'NO — set NC_PLUGIN_API_KEY'}`,
    `  Base URL:          ${baseUrl}`,
    `  Max results:       ${maxResults}`,
    '',
    `  Periodic summaries:  ${summaryEnabled ? 'enabled' : 'DISABLED (NC_SUMMARY_ENABLED=false)'}`,
    `  Summary every N:     ${everyN} turns`,
    `  Periodic turn count: ${periodicTurn !== null ? String(periodicTurn) : '(no file yet)'}`,
    `  Next summary at:     ${periodicTurn !== null ? String(Math.ceil((periodicTurn + 1) / everyN) * everyN) : `turn ${everyN}`}`,
    `  Haiku model:         ${process.env.NC_HAIKU_MODEL ?? 'claude-haiku-4-5 (default)'}`,
    `  ANTHROPIC_API_KEY:   ${hasAnthropicKey ? 'set' : 'NOT SET — periodic summaries will skip'}`,
  ];

  return ncBlock(lines.join('\n'));
}

async function handleHelp(_ctx: CommandContext): Promise<string> {
  const lines = [
    '[nc-help] Available /nc-* commands:',
    '',
  ];

  for (const [name, def] of Object.entries(COMMANDS)) {
    lines.push(`  /${name}`);
    lines.push(`    Usage: ${def.usage}`);
    lines.push(`    ${def.description}`);
    lines.push('');
  }

  lines.push('All commands inject their output as context for this turn.');
  lines.push('Normal memory recall is skipped when a /nc-* command is detected.');
  return ncBlock(lines.join('\n'));
}

// ---------------------------------------------------------------------------
// Command registry — add new commands here
// ---------------------------------------------------------------------------

const COMMANDS: Record<string, CommandDef> = {
  'nc-recall': {
    description: 'Force an immediate memory recall (bypasses seen-ID dedup).',
    usage: '/nc-recall [optional query text]',
    handler: handleRecall,
  },
  'nc-store': {
    description: 'Store user-provided text as a memory right now.',
    usage: '/nc-store <text to store>',
    handler: handleStore,
  },
  'nc-status': {
    description: 'Show turn count, session state, config, and periodic-summary settings.',
    usage: '/nc-status',
    handler: handleStatus,
  },
  'nc-help': {
    description: 'List all /nc-* commands.',
    usage: '/nc-help',
    handler: handleHelp,
  },
};

// ---------------------------------------------------------------------------
// Dispatcher — called from user-prompt-submit.ts
// ---------------------------------------------------------------------------

/**
 * If `query` starts with "/nc-", dispatch to the matching command.
 * Returns the stdout string to inject, or null if the query is not a /nc-* command.
 * Never throws — errors are formatted as nc-context blocks.
 */
export async function dispatchNcCommand(
  query: string,
  event: CcUserPromptSubmitEvent,
): Promise<string | null> {
  if (!query.startsWith('/nc-')) return null;

  const workspace = findProjectSlug(event.cwd ?? process.cwd());
  const sessionId = event.session_id ?? 'default';

  // Parse: "/nc-recall some query text" → argv = ["nc-recall", "some", "query", "text"]
  const rawCommand = query.slice(1); // strip leading /
  const argv = rawCommand.split(/\s+/);
  const commandName = argv[0]; // e.g. "nc-recall"

  const ctx: CommandContext = {
    event,
    rawCommand,
    argv,
    workspace,
    sessionId,
  };

  const def = COMMANDS[commandName];
  if (!def) {
    const known = Object.keys(COMMANDS).map((k) => `/${k}`).join(', ');
    return ncBlock(
      `[nc-plugin] Unknown command: /${commandName}\n` +
      `Known commands: ${known}\n` +
      `Try /nc-help for usage.`
    );
  }

  try {
    return await def.handler(ctx);
  } catch (err) {
    return ncBlock(`[nc-plugin/${commandName}] Unexpected error: ${err}`);
  }
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function ncBlock(content: string): string {
  return `<nc-context>\n${content}\n</nc-context>\n`;
}
