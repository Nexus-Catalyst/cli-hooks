"use strict";
/**
 * Cursor / VS Code Extension — Nexus-Catalyst memory hooks
 *
 * Distribution: VS Code Marketplace (covers Cursor + VS Code-compatible tools)
 *
 * TODO (ARD open question #1): Confirm that the VS Code extension API allows
 * writing to `.cursor/hooks.json` on install. Spike required before building
 * the activate() hook-merge logic below.
 *
 * TODO (ARD open question #3): Confirm how Cursor passes prompt text to hook
 * scripts (env var, stdin, args) so beforeSubmitPrompt can extract it.
 *
 * TODO (ARD open question #4): Confirm the memory injection mechanism for
 * Cursor's beforeSubmitPrompt — how does hook stdout reach model context?
 *
 * Implementation plan (after spikes resolve open questions):
 *   activate()
 *     → read .cursor/hooks.json (or {} if absent, warn on syntax error)
 *     → deep-merge NC hook entries for beforeSubmitPrompt + stop events
 *     → write back (NC entries never clobber pre-existing hooks)
 *
 *   deactivate()
 *     → read .cursor/hooks.json
 *     → remove only NC-marked entries
 *     → write back
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.activate = activate;
exports.deactivate = deactivate;
// eslint-disable-next-line @typescript-eslint/no-require-imports
const vscode = require('vscode');
function activate(context) {
    console.log('[nc-cursor-plugin] activated (stub — pending spike on ARD open questions 1, 3, 4)');
    void context;
}
function deactivate() {
    // no-op until hook merge logic is implemented
}
//# sourceMappingURL=extension.js.map