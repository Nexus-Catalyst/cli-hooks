/**
 * Cursor plugin — Nexus-Catalyst memory.
 *
 * Cursor is the one surface where memory cannot be wired through hooks.
 * Verified against Cursor 2026.06.02 (cursor-agent) by running the hooks live:
 *
 *   - `beforeSubmitPrompt` receives the prompt, but its result is read for exactly
 *     one thing — `continue === false`, i.e. block the submission. The prompt is
 *     passed to the model unchanged. There is NO field for adding context, and no
 *     way to rewrite the prompt. So a hook cannot inject memories.
 *   - `stop` DOES receive a real transcript path, so hook-based capture is possible
 *     and would be more reliable than asking the model to remember to store.
 *
 * Recall therefore has to run through the NC MCP tools, driven by an always-apply
 * Cursor rule. This installs that rule.
 */

import { existsSync, mkdirSync, copyFileSync, rmSync, readFileSync } from 'fs';
import { join, dirname } from 'path';

const RULE_FILENAME = 'nexus-catalyst.mdc';

function packagedRulePath(): string {
  // Resolved relative to the compiled file in dist/, so the rule ships with the package.
  return join(__dirname, '..', 'rules', RULE_FILENAME);
}

function projectRulePath(projectRoot: string): string {
  return join(projectRoot, '.cursor', 'rules', RULE_FILENAME);
}

/**
 * Install the memory rule into a project's .cursor/rules.
 *
 * Scoped to the project rather than ~/.cursor/rules because Cursor's Cloud agents
 * load project rules but NOT user-level ones — a user-level install would silently
 * do nothing there.
 */
export function install(projectRoot: string = process.cwd()): void {
  const target = projectRulePath(projectRoot);
  mkdirSync(dirname(target), { recursive: true });
  copyFileSync(packagedRulePath(), target);
  console.log(`[nc-cursor] installed memory rule → ${target}`);
  console.log('[nc-cursor] ensure the Nexus-Catalyst MCP server is configured in .cursor/mcp.json');
}

export function uninstall(projectRoot: string = process.cwd()): void {
  const target = projectRulePath(projectRoot);
  if (!existsSync(target)) {
    console.log('[nc-cursor] nothing to remove');
    return;
  }
  rmSync(target);
  console.log(`[nc-cursor] removed ${target}`);
}

/** Is the rule installed, and is it the version we ship? */
export function status(projectRoot: string = process.cwd()): void {
  const target = projectRulePath(projectRoot);
  if (!existsSync(target)) {
    console.log('[nc-cursor] memory rule NOT installed — run: nc-cursor install');
    return;
  }
  const installed = readFileSync(target, 'utf8');
  const packaged = readFileSync(packagedRulePath(), 'utf8');
  console.log(installed === packaged
    ? `[nc-cursor] memory rule installed and current → ${target}`
    : `[nc-cursor] memory rule installed but STALE → ${target} (re-run: nc-cursor install)`);
}
