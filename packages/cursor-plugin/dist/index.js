"use strict";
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
Object.defineProperty(exports, "__esModule", { value: true });
exports.install = install;
exports.uninstall = uninstall;
exports.status = status;
const fs_1 = require("fs");
const path_1 = require("path");
const RULE_FILENAME = 'nexus-catalyst.mdc';
function packagedRulePath() {
    // Resolved relative to the compiled file in dist/, so the rule ships with the package.
    return (0, path_1.join)(__dirname, '..', 'rules', RULE_FILENAME);
}
function projectRulePath(projectRoot) {
    return (0, path_1.join)(projectRoot, '.cursor', 'rules', RULE_FILENAME);
}
/**
 * Install the memory rule into a project's .cursor/rules.
 *
 * Scoped to the project rather than ~/.cursor/rules because Cursor's Cloud agents
 * load project rules but NOT user-level ones — a user-level install would silently
 * do nothing there.
 */
function install(projectRoot = process.cwd()) {
    const target = projectRulePath(projectRoot);
    (0, fs_1.mkdirSync)((0, path_1.dirname)(target), { recursive: true });
    (0, fs_1.copyFileSync)(packagedRulePath(), target);
    console.log(`[nc-cursor] installed memory rule → ${target}`);
    console.log('[nc-cursor] ensure the Nexus-Catalyst MCP server is configured in .cursor/mcp.json');
}
function uninstall(projectRoot = process.cwd()) {
    const target = projectRulePath(projectRoot);
    if (!(0, fs_1.existsSync)(target)) {
        console.log('[nc-cursor] nothing to remove');
        return;
    }
    (0, fs_1.rmSync)(target);
    console.log(`[nc-cursor] removed ${target}`);
}
/** Is the rule installed, and is it the version we ship? */
function status(projectRoot = process.cwd()) {
    const target = projectRulePath(projectRoot);
    if (!(0, fs_1.existsSync)(target)) {
        console.log('[nc-cursor] memory rule NOT installed — run: nc-cursor install');
        return;
    }
    const installed = (0, fs_1.readFileSync)(target, 'utf8');
    const packaged = (0, fs_1.readFileSync)(packagedRulePath(), 'utf8');
    console.log(installed === packaged
        ? `[nc-cursor] memory rule installed and current → ${target}`
        : `[nc-cursor] memory rule installed but STALE → ${target} (re-run: nc-cursor install)`);
}
//# sourceMappingURL=index.js.map