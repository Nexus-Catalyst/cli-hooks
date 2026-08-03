/**
 * Grok plugin — Nexus-Catalyst memory.
 *
 * Grok is a hybrid surface (verified 2026-07-15):
 *   - Recall: MCP-driven. Grok hooks CANNOT inject context — a user_prompt_submit
 *     hook fires but its stdout never reaches the model. So recall runs through
 *     the NC MCP tools, prompted by an AGENTS.md rule.
 *   - Store: hook-guaranteed. The `stop` hook receives a real transcript path, so
 *     capture does not depend on the model calling store_context.
 *
 * install() writes both: the AGENTS.md rule (recall) and the ~/.grok/hooks stop
 * hook (store).
 */

import {
  existsSync,
  mkdirSync,
  writeFileSync,
  readFileSync,
  copyFileSync,
  rmSync,
} from 'fs';
import { join, dirname } from 'path';
import { homedir } from 'os';

const RULE_MARKER_BEGIN = '<!-- nc-memory:begin -->';
const RULE_MARKER_END = '<!-- nc-memory:end -->';
const HOOK_CONFIG_NAME = 'nc-nexus-catalyst.json';

function packagedRulePath(): string {
  return join(__dirname, '..', 'rules', 'nexus-catalyst-memory.md');
}

function packagedHookScript(): string {
  return join(__dirname, 'hooks', 'stop.js');
}

/** Merge the memory rule into a project's AGENTS.md between markers (idempotent). */
function upsertRule(agentsPath: string): void {
  const block = readFileSync(packagedRulePath(), 'utf8').trim();
  let body = existsSync(agentsPath) ? readFileSync(agentsPath, 'utf8') : '';

  const begin = body.indexOf(RULE_MARKER_BEGIN);
  const end = body.indexOf(RULE_MARKER_END);
  if (begin !== -1 && end !== -1) {
    // Replace the existing block in place.
    body = body.slice(0, begin) + block + body.slice(end + RULE_MARKER_END.length);
  } else {
    body = body.trim() + (body.trim() ? '\n\n' : '') + block + '\n';
  }
  mkdirSync(dirname(agentsPath), { recursive: true });
  writeFileSync(agentsPath, body, 'utf8');
}

/** Write the grok stop hook into ~/.grok/hooks (or a project .grok/hooks). */
function installHook(grokHooksDir: string): void {
  mkdirSync(grokHooksDir, { recursive: true });
  const script = packagedHookScript();
  const config = {
    hooks: {
      Stop: [{ hooks: [{ type: 'command', command: `node "${script}"` }] }],
    },
  };
  writeFileSync(join(grokHooksDir, HOOK_CONFIG_NAME), JSON.stringify(config, null, 2) + '\n', 'utf8');
}

export function install(projectRoot: string = process.cwd()): void {
  const agentsPath = join(projectRoot, 'AGENTS.md');
  upsertRule(agentsPath);
  console.log(`[nc-grok] recall rule → ${agentsPath}`);

  const grokHooksDir = join(homedir(), '.grok', 'hooks');
  installHook(grokHooksDir);
  console.log(`[nc-grok] store hook → ${join(grokHooksDir, HOOK_CONFIG_NAME)}`);
  console.log('[nc-grok] ensure the Nexus-Catalyst MCP server is configured for grok (it reads ~/.claude.json)');
}

export function uninstall(projectRoot: string = process.cwd()): void {
  const agentsPath = join(projectRoot, 'AGENTS.md');
  if (existsSync(agentsPath)) {
    const body = readFileSync(agentsPath, 'utf8');
    const begin = body.indexOf(RULE_MARKER_BEGIN);
    const end = body.indexOf(RULE_MARKER_END);
    if (begin !== -1 && end !== -1) {
      const cleaned = (body.slice(0, begin) + body.slice(end + RULE_MARKER_END.length)).replace(/\n{3,}/g, '\n\n').trim();
      writeFileSync(agentsPath, cleaned ? cleaned + '\n' : '', 'utf8');
      console.log(`[nc-grok] removed rule from ${agentsPath}`);
    }
  }
  const hookConfig = join(homedir(), '.grok', 'hooks', HOOK_CONFIG_NAME);
  if (existsSync(hookConfig)) {
    rmSync(hookConfig);
    console.log(`[nc-grok] removed ${hookConfig}`);
  }
}

export function status(projectRoot: string = process.cwd()): void {
  const agentsPath = join(projectRoot, 'AGENTS.md');
  const ruleOk = existsSync(agentsPath) && readFileSync(agentsPath, 'utf8').includes(RULE_MARKER_BEGIN);
  const hookConfig = join(homedir(), '.grok', 'hooks', HOOK_CONFIG_NAME);
  const hookOk = existsSync(hookConfig);
  console.log(`[nc-grok] recall rule (AGENTS.md): ${ruleOk ? 'installed' : 'MISSING'}`);
  console.log(`[nc-grok] store hook (~/.grok/hooks): ${hookOk ? 'installed' : 'MISSING'}`);
  if (!ruleOk || !hookOk) console.log('[nc-grok] run: nc-grok install');
}
