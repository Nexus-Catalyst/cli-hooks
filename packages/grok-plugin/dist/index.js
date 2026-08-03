// GENERATED FILE — do not edit. Source: src/. Rebuild: npm run build.
"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/index.ts
var src_exports = {};
__export(src_exports, {
  install: () => install,
  status: () => status,
  uninstall: () => uninstall
});
module.exports = __toCommonJS(src_exports);
var import_fs = require("fs");
var import_path = require("path");
var import_os = require("os");
var RULE_MARKER_BEGIN = "<!-- nc-memory:begin -->";
var RULE_MARKER_END = "<!-- nc-memory:end -->";
var HOOK_CONFIG_NAME = "nc-nexus-catalyst.json";
function packagedRulePath() {
  return (0, import_path.join)(__dirname, "..", "rules", "nexus-catalyst-memory.md");
}
function packagedHookScript() {
  return (0, import_path.join)(__dirname, "hooks", "stop.js");
}
function upsertRule(agentsPath) {
  const block = (0, import_fs.readFileSync)(packagedRulePath(), "utf8").trim();
  let body = (0, import_fs.existsSync)(agentsPath) ? (0, import_fs.readFileSync)(agentsPath, "utf8") : "";
  const begin = body.indexOf(RULE_MARKER_BEGIN);
  const end = body.indexOf(RULE_MARKER_END);
  if (begin !== -1 && end !== -1) {
    body = body.slice(0, begin) + block + body.slice(end + RULE_MARKER_END.length);
  } else {
    body = body.trim() + (body.trim() ? "\n\n" : "") + block + "\n";
  }
  (0, import_fs.mkdirSync)((0, import_path.dirname)(agentsPath), { recursive: true });
  (0, import_fs.writeFileSync)(agentsPath, body, "utf8");
}
function installHook(grokHooksDir) {
  (0, import_fs.mkdirSync)(grokHooksDir, { recursive: true });
  const script = packagedHookScript();
  const config = {
    hooks: {
      Stop: [{ hooks: [{ type: "command", command: `node "${script}"` }] }]
    }
  };
  (0, import_fs.writeFileSync)((0, import_path.join)(grokHooksDir, HOOK_CONFIG_NAME), JSON.stringify(config, null, 2) + "\n", "utf8");
}
function install(projectRoot = process.cwd()) {
  const agentsPath = (0, import_path.join)(projectRoot, "AGENTS.md");
  upsertRule(agentsPath);
  console.log(`[nc-grok] recall rule \u2192 ${agentsPath}`);
  const grokHooksDir = (0, import_path.join)((0, import_os.homedir)(), ".grok", "hooks");
  installHook(grokHooksDir);
  console.log(`[nc-grok] store hook \u2192 ${(0, import_path.join)(grokHooksDir, HOOK_CONFIG_NAME)}`);
  console.log("[nc-grok] ensure the Nexus-Catalyst MCP server is configured for grok (it reads ~/.claude.json)");
}
function uninstall(projectRoot = process.cwd()) {
  const agentsPath = (0, import_path.join)(projectRoot, "AGENTS.md");
  if ((0, import_fs.existsSync)(agentsPath)) {
    const body = (0, import_fs.readFileSync)(agentsPath, "utf8");
    const begin = body.indexOf(RULE_MARKER_BEGIN);
    const end = body.indexOf(RULE_MARKER_END);
    if (begin !== -1 && end !== -1) {
      const cleaned = (body.slice(0, begin) + body.slice(end + RULE_MARKER_END.length)).replace(/\n{3,}/g, "\n\n").trim();
      (0, import_fs.writeFileSync)(agentsPath, cleaned ? cleaned + "\n" : "", "utf8");
      console.log(`[nc-grok] removed rule from ${agentsPath}`);
    }
  }
  const hookConfig = (0, import_path.join)((0, import_os.homedir)(), ".grok", "hooks", HOOK_CONFIG_NAME);
  if ((0, import_fs.existsSync)(hookConfig)) {
    (0, import_fs.rmSync)(hookConfig);
    console.log(`[nc-grok] removed ${hookConfig}`);
  }
}
function status(projectRoot = process.cwd()) {
  const agentsPath = (0, import_path.join)(projectRoot, "AGENTS.md");
  const ruleOk = (0, import_fs.existsSync)(agentsPath) && (0, import_fs.readFileSync)(agentsPath, "utf8").includes(RULE_MARKER_BEGIN);
  const hookConfig = (0, import_path.join)((0, import_os.homedir)(), ".grok", "hooks", HOOK_CONFIG_NAME);
  const hookOk = (0, import_fs.existsSync)(hookConfig);
  console.log(`[nc-grok] recall rule (AGENTS.md): ${ruleOk ? "installed" : "MISSING"}`);
  console.log(`[nc-grok] store hook (~/.grok/hooks): ${hookOk ? "installed" : "MISSING"}`);
  if (!ruleOk || !hookOk)
    console.log("[nc-grok] run: nc-grok install");
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  install,
  status,
  uninstall
});
