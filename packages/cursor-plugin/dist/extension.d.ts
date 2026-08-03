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
declare const vscode: any;
export declare function activate(context: typeof vscode.ExtensionContext): void;
export declare function deactivate(): void;
export {};
//# sourceMappingURL=extension.d.ts.map