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
/**
 * Install the memory rule into a project's .cursor/rules.
 *
 * Scoped to the project rather than ~/.cursor/rules because Cursor's Cloud agents
 * load project rules but NOT user-level ones — a user-level install would silently
 * do nothing there.
 */
export declare function install(projectRoot?: string): void;
export declare function uninstall(projectRoot?: string): void;
/** Is the rule installed, and is it the version we ship? */
export declare function status(projectRoot?: string): void;
//# sourceMappingURL=index.d.ts.map