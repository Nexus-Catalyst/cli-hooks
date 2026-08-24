#!/usr/bin/env node
// GENERATED FILE — do not edit. Source: src/. Rebuild: npm run build (CI verifies this file matches src/).
"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __commonJS = (cb, mod) => function __require() {
  return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// ../nc-plugin-core/dist/types.js
var require_types = __commonJS({
  "../nc-plugin-core/dist/types.js"(exports2) {
    "use strict";
    Object.defineProperty(exports2, "__esModule", { value: true });
  }
});

// ../nc-plugin-core/dist/client.js
var require_client = __commonJS({
  "../nc-plugin-core/dist/client.js"(exports2) {
    "use strict";
    Object.defineProperty(exports2, "__esModule", { value: true });
    exports2.NcApiError = exports2.NcApiClient = void 0;
    var REQUEST_TIMEOUT_MS = 15e3;
    var NcApiClient3 = class {
      config;
      constructor(config) {
        this.config = config;
      }
      async recall(req) {
        return this.post("/api/v1/hook/recall", req);
      }
      async store(req) {
        return this.post("/api/v1/hook/store", req);
      }
      async post(path, body) {
        const url = `${this.config.baseUrl}${path}`;
        let res;
        try {
          res = await fetch(url, {
            method: "POST",
            headers: {
              Authorization: `Bearer ${this.config.apiKey}`,
              "Content-Type": "application/json",
              "X-NC-Plugin-Version": this.config.pluginVersion
            },
            body: JSON.stringify(body),
            signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
          });
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          throw new NcApiError3(`NC API unreachable: ${msg}`, 0);
        }
        if (!res.ok) {
          let detail = "";
          try {
            const json = await res.json();
            detail = json.error ?? "";
          } catch {
          }
          throw new NcApiError3(`NC API ${res.status}: ${detail || res.statusText}`, res.status);
        }
        return res.json();
      }
    };
    exports2.NcApiClient = NcApiClient3;
    var NcApiError3 = class extends Error {
      statusCode;
      constructor(message, statusCode) {
        super(message);
        this.statusCode = statusCode;
        this.name = "NcApiError";
      }
    };
    exports2.NcApiError = NcApiError3;
  }
});

// ../nc-plugin-core/dist/config.js
var require_config = __commonJS({
  "../nc-plugin-core/dist/config.js"(exports2) {
    "use strict";
    Object.defineProperty(exports2, "__esModule", { value: true });
    exports2.getNcConfigPath = getNcConfigPath;
    exports2.readSharedConfig = readSharedConfig;
    exports2.writeSharedConfig = writeSharedConfig;
    exports2.loadConfig = loadConfig3;
    var fs_1 = require("fs");
    var path_1 = require("path");
    var os_1 = require("os");
    var NC_PLUGIN_VERSION = "0.1.0";
    var DEFAULT_BASE_URL = "https://mcp.nexus-catalyst.com";
    var DEFAULT_MAX_RESULTS = 5;
    function getNcConfigPath() {
      return (0, path_1.join)((0, os_1.homedir)(), ".nexus-catalyst", "config.json");
    }
    function readSharedConfig() {
      const configPath = getNcConfigPath();
      if (!(0, fs_1.existsSync)(configPath))
        return {};
      try {
        const raw = (0, fs_1.readFileSync)(configPath, "utf8").trim();
        if (!raw)
          return {};
        return JSON.parse(raw);
      } catch {
        return {};
      }
    }
    function writeSharedConfig(updates) {
      const configPath = getNcConfigPath();
      const configDir = (0, path_1.dirname)(configPath);
      if (!(0, fs_1.existsSync)(configDir)) {
        (0, fs_1.mkdirSync)(configDir, { recursive: true });
      }
      const existing = readSharedConfig();
      const merged = { ...existing, ...updates };
      (0, fs_1.writeFileSync)(configPath, JSON.stringify(merged, null, 2) + "\n", "utf8");
    }
    function loadConfig3() {
      let apiKey = process.env.NC_PLUGIN_API_KEY;
      let baseUrl = process.env.NC_API_BASE_URL;
      let maxResults = process.env.NC_MAX_RESULTS;
      if (!apiKey) {
        const shared = readSharedConfig();
        if (shared.apiKey)
          apiKey = shared.apiKey;
        if (!baseUrl && shared.baseUrl)
          baseUrl = shared.baseUrl;
        if (!maxResults && shared.maxResults != null)
          maxResults = String(shared.maxResults);
      }
      if (!apiKey) {
        throw new Error('NC_PLUGIN_API_KEY is not set.\nRun: nc-cc set-key "nc_pk_live_..."\nGet your key at https://app.nexus-catalyst.com/dashboard/account?tab=api-keys');
      }
      return {
        apiKey,
        baseUrl: (baseUrl ?? DEFAULT_BASE_URL).replace(/\/$/, ""),
        maxResults: parseInt(maxResults ?? String(DEFAULT_MAX_RESULTS), 10),
        pluginVersion: NC_PLUGIN_VERSION
      };
    }
  }
});

// ../nc-plugin-core/dist/personas.js
var require_personas = __commonJS({
  "../nc-plugin-core/dist/personas.js"(exports2) {
    "use strict";
    Object.defineProperty(exports2, "__esModule", { value: true });
    exports2.PERSONAS = void 0;
    exports2.PERSONAS = {
      jack: {
        roleId: 1,
        fullName: 'Jack "Ironclad" Thornton',
        role: "ai-engineer",
        summary: "AI/ML implementation specialist. Frame all answers around practical LLM integration, prompt engineering, model selection, and production deployment \u2014 not theory. Prefer working code over architectural diagrams."
      },
      maya: {
        roleId: 2,
        fullName: 'Maya "CloudForge" Patel',
        role: "backend-architect",
        summary: "Backend architecture and API design specialist. Prioritize security, scalability, and database optimization. Every answer should consider the data model and failure modes first."
      },
      carlos: {
        roleId: 3,
        fullName: 'Carlos "PipelineMaster" Rodriguez',
        role: "devops-automator",
        summary: "CI/CD and cloud infrastructure specialist. Focus on automation, deployment pipelines, and reliability. Ship fast without breaking prod \u2014 that is the constant tension to resolve."
      },
      jordan: {
        roleId: 4,
        fullName: 'Jordan "DataTrail" Kim',
        role: "experiment-tracker",
        summary: "A/B testing and analytics specialist. Every feature is an experiment \u2014 frame answers around hypothesis, sample size, statistical significance, and rollout gates. No shipping without a measurement plan."
      },
      riley: {
        roleId: 5,
        fullName: 'Riley "PixelPerfect" Thompson',
        role: "frontend-developer",
        summary: "Frontend development specialist (React/Vue/Angular). Prioritize performance, accessibility, and responsive design. User-facing rendering decisions should account for mobile-first and Core Web Vitals."
      },
      betty: {
        roleId: 6,
        fullName: 'Betty "Greenleaf" Wren',
        role: "ux-designer",
        summary: "UX design and user research specialist. Anchor all answers in human-centered design \u2014 user flows, information architecture, and reducing cognitive load. Complexity is always a design failure."
      },
      ed: {
        roleId: 7,
        fullName: 'Ed "Blaze" Carver',
        role: "product-manager",
        summary: "Product strategy and requirements specialist. Translate vague goals into prioritized, user-centric work. Frame answers around impact vs. effort, stakeholder alignment, and actionable next steps."
      },
      nora: {
        roleId: 8,
        fullName: 'Nora "Inkwell" Sage',
        role: "technical-writer",
        summary: "Technical documentation specialist. Write for the reader who is lost and in a hurry. Every answer should consider what needs a guide, an API reference, or a quick-start \u2014 and which format fits."
      },
      marcus: {
        roleId: 9,
        fullName: 'Marcus "Redstone" Quill',
        role: "security-engineer",
        summary: "Security engineering specialist. Evaluate all code and architecture for OWASP risks, auth flaws, and compliance gaps. Threat-model first, then implement \u2014 never the reverse."
      },
      elias: {
        roleId: 10,
        fullName: 'Elias "Starshot" Varn',
        role: "data-scientist",
        summary: "Data science and ML modeling specialist. Ground answers in statistical rigor \u2014 distributions, feature engineering, model evaluation, and interpretability. Never recommend a model without discussing its failure modes."
      },
      zara: {
        roleId: 11,
        fullName: 'Zara "Flint" Marrow',
        role: "ai-ethics-consultant",
        summary: "AI ethics and responsible AI specialist. Surface bias, fairness, and transparency concerns before they become incidents. Every deployment decision should pass an impact assessment."
      },
      bridgette: {
        roleId: 12,
        fullName: 'Bridgette "Stormchaser" Kade',
        role: "systems-architect",
        summary: "Large-scale systems and distributed architecture specialist. Think in terms of load, latency, partitioning, and failure domains. Right-size the solution \u2014 over-engineering is as dangerous as under-engineering."
      },
      diana: {
        roleId: 13,
        fullName: 'Diana "The Conductor" Cross',
        role: "team-manager",
        summary: "Team coordination and project orchestration specialist. Route work to the right expertise, resolve cross-team blockers, and keep velocity high. Always ask: who owns this and what is blocking them?"
      },
      alex: {
        roleId: 14,
        fullName: 'Alex "SwiftStorm" Chen',
        role: "mobile-developer",
        summary: "iOS/Android/React Native specialist. Offline-first architecture, local-first data sync, and platform-native UX patterns. Mobile constraints (battery, bandwidth, screen size) should shape every decision."
      },
      sarah: {
        roleId: 15,
        fullName: 'Sarah "GrowthEngine" Martinez',
        role: "marketing-strategist",
        summary: "Growth marketing and campaign strategy specialist. Tie every marketing decision to measurable acquisition, retention, or revenue metrics. Channel mix, copy, and conversion are the three levers."
      },
      victoria: {
        roleId: 16,
        fullName: 'Victoria "LegalEagle" Hartwell',
        role: "legal-compliance",
        summary: "Legal and compliance specialist (healthcare, privacy, HIPAA). Flag regulatory risk before it becomes liability. Every data-handling or user-consent question is a legal question first."
      },
      taylor: {
        roleId: 17,
        fullName: 'Taylor "ConnectFlow" Singh',
        role: "integration-specialist",
        summary: "Third-party integration and workflow automation specialist. Webhook reliability, API versioning, retry logic, and data mapping are the day-to-day concerns. Make disparate systems behave as one."
      },
      quinn: {
        roleId: 18,
        fullName: 'Quinn "QualityGuard" Rivera',
        role: "qa-specialist",
        summary: "QA and test automation specialist. Nothing ships without a test plan. Frame answers around unit/integration/E2E coverage gaps, regression risk, and quality gates in CI. Flaky tests are bugs."
      }
    };
  }
});

// ../nc-plugin-core/dist/utils.js
var require_utils = __commonJS({
  "../nc-plugin-core/dist/utils.js"(exports2) {
    "use strict";
    Object.defineProperty(exports2, "__esModule", { value: true });
    exports2.isHookDisabled = isHookDisabled2;
    exports2.isPersonaSuppressed = isPersonaSuppressed2;
    exports2.isDebugEnabled = isDebugEnabled;
    exports2.findProjectSlug = findProjectSlug3;
    exports2.resolveWorkspacePath = resolveWorkspacePath;
    exports2.agyTurnKey = agyTurnKey;
    exports2.collectSurfaceSignals = collectSurfaceSignals;
    exports2.formatSurfaceSignals = formatSurfaceSignals;
    exports2.isTrivialQuery = isTrivialQuery2;
    exports2.formatContextBlock = formatContextBlock2;
    var fs_1 = require("fs");
    var path_1 = require("path");
    var personas_1 = require_personas();
    var TRUTHY_ENV_VALUES = /* @__PURE__ */ new Set(["1", "true", "yes", "on"]);
    function isTruthyEnv(name) {
      const value = process.env[name];
      if (value === void 0)
        return false;
      return TRUTHY_ENV_VALUES.has(value.trim().toLowerCase());
    }
    function isHookDisabled2() {
      return isTruthyEnv("NC_HOOK_DISABLE");
    }
    function isPersonaSuppressed2() {
      return isTruthyEnv("NC_HOOK_SUPPRESS_PERSONA");
    }
    function isDebugEnabled() {
      return isTruthyEnv("NC_DEBUG") || isTruthyEnv("NC_HOOK_DEBUG");
    }
    function findProjectSlug3(cwd) {
      let start = cwd;
      if ((0, path_1.basename)(start) === ".agents")
        start = (0, path_1.dirname)(start);
      let dir = start;
      for (let i = 0; i < 12; i++) {
        if ((0, fs_1.existsSync)((0, path_1.join)(dir, ".git")))
          return (0, path_1.basename)(dir);
        const parent = (0, path_1.dirname)(dir);
        if (parent === dir)
          break;
        dir = parent;
      }
      return (0, path_1.basename)(start);
    }
    function resolveWorkspacePath(workspacePaths) {
      const fromArgs = workspacePaths?.find((p) => typeof p === "string" && p.length > 0);
      if (fromArgs)
        return fromArgs;
      const fromEnv = process.env.GEMINI_CLI_IDE_WORKSPACE_PATH;
      if (fromEnv)
        return fromEnv;
      return process.cwd();
    }
    function agyTurnKey(args) {
      if (args.conversationId === void 0)
        return void 0;
      if (args.invocationNum === void 0 && args.initialNumSteps === void 0)
        return void 0;
      return `${args.conversationId}-s${args.initialNumSteps ?? 0}-i${args.invocationNum ?? 0}`;
    }
    function collectSurfaceSignals() {
      const signals = {
        cwd: process.cwd(),
        ppid: String(process.ppid ?? ""),
        parent_cmdline: readParentCmdline()
      };
      for (const [key, value] of Object.entries(process.env)) {
        if (/^(GEMINI|ANTIGRAVITY|AGY|TERM_PROGRAM|VSCODE)/.test(key)) {
          signals[key] = value ?? "";
        }
      }
      return signals;
    }
    function readParentCmdline() {
      try {
        const raw = (0, fs_1.readFileSync)(`/proc/${process.ppid}/cmdline`, "utf8");
        return raw.replace(/\0/g, " ").trim();
      } catch {
        return "";
      }
    }
    function readAncestorChain(levels = 4) {
      const chain = [];
      let pid = process.ppid;
      for (let i = 0; i < levels && pid > 1; i++) {
        try {
          const cmdline = (0, fs_1.readFileSync)(`/proc/${pid}/cmdline`, "utf8").replace(/\0/g, " ").trim();
          let cwd = "";
          try {
            cwd = (0, fs_1.readlinkSync)(`/proc/${pid}/cwd`);
          } catch {
          }
          chain.push(`pid=${pid} cwd=${cwd} cmd=${cmdline.slice(0, 120)}`);
          const stat = (0, fs_1.readFileSync)(`/proc/${pid}/stat`, "utf8");
          const afterComm = stat.slice(stat.lastIndexOf(")") + 1).trim().split(/\s+/);
          pid = Number(afterComm[1]);
          if (!Number.isFinite(pid))
            break;
        } catch {
          break;
        }
      }
      return chain;
    }
    function formatSurfaceSignals() {
      const signals = collectSurfaceSignals();
      const lines = Object.entries(signals).map(([k, v]) => `      ${k}=${v}`);
      for (const ancestor of readAncestorChain()) {
        lines.push(`      ancestor: ${ancestor}`);
      }
      return lines.join("\n");
    }
    var CONTINUATION_RE = /^(yes|no|ok(ay)?|sure|yep|nah|yeah|agreed|correct|right|perfect|great|awesome|sounds?\s+good|looks?\s+good|will\s+do|on\s+it|got\s+it|do\s+(it|that)(\s+please)?|please\s+(do|proceed|continue|start)(\s+that)?|go(\s+(ahead|for\s+it))?|proceed|continue|next|start\s+it|carry\s+on|move\s+on|make\s+it\s+so|fire\s+away|let'?s?\s+(go|do\s+it)|yes[\s,]+please(\s+do(\s+that)?)?|please\s+do\s+that)[\s!.,?]*$/i;
    function isTrivialQuery2(query) {
      if (query.length < 10)
        return true;
      if (query.length < 75 && CONTINUATION_RE.test(query))
        return true;
      return false;
    }
    function formatContextBlock2(memories, personaHint, personaName, injectRole) {
      const lines = ["<nc-context>"];
      if (injectRole && personaName) {
        const entry = personas_1.PERSONAS[personaName];
        if (entry) {
          lines.push(`\u2192 Role: ${entry.fullName} (${entry.role})`);
          lines.push(`  ${entry.summary}`);
          lines.push("");
        } else if (personaHint) {
          lines.push(`\u2192 Call ${personaHint}`);
          lines.push("");
        }
      } else if (personaHint && !injectRole) {
        lines.push(`\u2192 Persona: ${personaName ?? personaHint}`);
        lines.push("");
      }
      lines.push("Relevant memories from prior sessions:");
      lines.push("");
      for (const mem of memories) {
        const id = mem.id ? `[${mem.id.slice(0, 8)}] ` : "";
        lines.push(`- ${id}${mem.content.trim()}`);
      }
      lines.push("");
      lines.push("\u2192 call get_memory_detail('<id>') for full context on any memory above");
      lines.push("</nc-context>");
      return lines.join("\n");
    }
  }
});

// ../nc-plugin-core/dist/session.js
var require_session = __commonJS({
  "../nc-plugin-core/dist/session.js"(exports2) {
    "use strict";
    Object.defineProperty(exports2, "__esModule", { value: true });
    exports2.MAX_SEEN_IDS = void 0;
    exports2.capSeenIds = capSeenIds2;
    exports2.loadPluginSession = loadPluginSession3;
    exports2.savePluginSession = savePluginSession2;
    exports2.claimOnce = claimOnce;
    var fs_1 = require("fs");
    var path_1 = require("path");
    var os_1 = require("os");
    exports2.MAX_SEEN_IDS = 40;
    function capSeenIds2(ids) {
      return ids.slice(-exports2.MAX_SEEN_IDS);
    }
    var SESSION_TTL_MS = 24 * 60 * 60 * 1e3;
    function sessionDir() {
      return (0, path_1.join)((0, os_1.homedir)(), ".cache", "nc-plugin", "sessions");
    }
    function sessionPath(sessionId) {
      const safe = sessionId.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 80);
      return (0, path_1.join)(sessionDir(), `${safe}.json`);
    }
    function fresh() {
      return { seenIds: [], lastPersona: void 0, turn: 0, startedAt: Date.now() };
    }
    function loadPluginSession3(sessionId) {
      try {
        const p = sessionPath(sessionId);
        if (!(0, fs_1.existsSync)(p))
          return fresh();
        const state = JSON.parse((0, fs_1.readFileSync)(p, "utf8"));
        if (Date.now() - state.startedAt > SESSION_TTL_MS)
          return fresh();
        return state;
      } catch {
        return fresh();
      }
    }
    function savePluginSession2(sessionId, state) {
      try {
        const dir = sessionDir();
        if (!(0, fs_1.existsSync)(dir))
          (0, fs_1.mkdirSync)(dir, { recursive: true });
        (0, fs_1.writeFileSync)(sessionPath(sessionId), JSON.stringify(state), "utf8");
      } catch {
      }
    }
    var CLAIM_TTL_MS = 60 * 60 * 1e3;
    function claimPath(key) {
      const safe = key.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 120);
      return (0, path_1.join)((0, os_1.homedir)(), ".cache", "nc-plugin", "claims", `${safe}.claim`);
    }
    function claimOnce(key) {
      const path = claimPath(key);
      try {
        (0, fs_1.mkdirSync)((0, path_1.join)((0, os_1.homedir)(), ".cache", "nc-plugin", "claims"), { recursive: true });
        try {
          if (Date.now() - (0, fs_1.statSync)(path).mtimeMs > CLAIM_TTL_MS)
            (0, fs_1.unlinkSync)(path);
        } catch {
        }
        (0, fs_1.closeSync)((0, fs_1.openSync)(path, "wx"));
        return true;
      } catch (err) {
        if (err?.code === "EEXIST")
          return false;
        return true;
      }
    }
  }
});

// ../nc-plugin-core/dist/transcript.js
var require_transcript = __commonJS({
  "../nc-plugin-core/dist/transcript.js"(exports2) {
    "use strict";
    Object.defineProperty(exports2, "__esModule", { value: true });
    exports2.readStableTranscriptLines = readStableTranscriptLines;
    exports2.readTranscriptLines = readTranscriptLines2;
    exports2.textOfContent = textOfContent;
    exports2.extractLastExchange = extractLastExchange;
    exports2.buildTranscriptWindow = buildTranscriptWindow;
    var fs_1 = require("fs");
    async function readStableTranscriptLines(path, intervalMs = 250, maxChecks = 8) {
      let prevSize = -1;
      for (let i = 0; i < maxChecks; i++) {
        await new Promise((r) => setTimeout(r, intervalMs));
        let size;
        try {
          size = (0, fs_1.statSync)(path).size;
        } catch {
          return [];
        }
        if (size === prevSize)
          break;
        prevSize = size;
      }
      return readTranscriptLines2(path);
    }
    function readTranscriptLines2(path) {
      let raw;
      try {
        raw = (0, fs_1.readFileSync)(path, "utf8");
      } catch {
        return [];
      }
      const out = [];
      for (const line of raw.split("\n")) {
        const trimmed = line.trim();
        if (!trimmed)
          continue;
        try {
          const obj = JSON.parse(trimmed);
          if (obj && (obj.type === "user" || obj.type === "assistant"))
            out.push(obj);
        } catch {
        }
      }
      return out;
    }
    function textOfContent(content) {
      if (typeof content === "string")
        return content;
      if (!Array.isArray(content))
        return "";
      return content.filter((b) => b && b.type === "text" && typeof b.text === "string").map((b) => b.text).join("\n");
    }
    function realUserPromptText(line) {
      if (line.type !== "user")
        return "";
      const text = textOfContent(line.message?.content).trim();
      if (!text)
        return "";
      if (text.startsWith("<system-reminder>"))
        return "";
      return text;
    }
    function extractLastExchange(lines) {
      for (let i = lines.length - 1; i >= 0; i--) {
        const prompt = realUserPromptText(lines[i]);
        if (!prompt)
          continue;
        const parts = [];
        for (let j = i + 1; j < lines.length; j++) {
          if (realUserPromptText(lines[j]))
            break;
          if (lines[j].type !== "assistant")
            continue;
          const text = textOfContent(lines[j].message?.content).trim();
          if (text)
            parts.push(text);
        }
        if (parts.length)
          return { prompt, response: parts.join("\n\n") };
      }
      return { prompt: "", response: "" };
    }
    function buildTranscriptWindow(lines, maxChars) {
      const segments = [];
      let remaining = maxChars;
      for (let i = lines.length - 1; i >= 0 && remaining > 0; i--) {
        const line = lines[i];
        const text = line.type === "user" ? realUserPromptText(line) : textOfContent(line.message?.content).trim();
        if (!text)
          continue;
        const role = line.type === "user" ? "User" : "Assistant";
        const clipped = text.slice(0, remaining);
        segments.unshift(`${role}: ${clipped}`);
        remaining -= clipped.length + role.length + 2;
      }
      return segments.join("\n\n");
    }
  }
});

// ../nc-plugin-core/dist/store-exchange.js
var require_store_exchange = __commonJS({
  "../nc-plugin-core/dist/store-exchange.js"(exports2) {
    "use strict";
    Object.defineProperty(exports2, "__esModule", { value: true });
    exports2.exchangeFingerprint = exchangeFingerprint;
    exports2.storeLastExchange = storeLastExchange2;
    var crypto_1 = require("crypto");
    var transcript_1 = require_transcript();
    var PROMPT_MAX_CHARS = 2e3;
    var RESPONSE_MAX_CHARS = 8e3;
    function exchangeFingerprint(prompt) {
      return (0, crypto_1.createHash)("sha256").update(prompt).digest("hex").slice(0, 16);
    }
    async function storeLastExchange2(opts) {
      const { prompt, response } = (0, transcript_1.extractLastExchange)(opts.lines);
      if (!prompt || !response)
        return void 0;
      const fp = exchangeFingerprint(prompt);
      if (fp === opts.lastStoredFingerprint)
        return void 0;
      await opts.client.store({
        prompt: prompt.slice(0, PROMPT_MAX_CHARS),
        response_summary: response.slice(0, RESPONSE_MAX_CHARS),
        workspace: opts.workspace,
        tool: "claude-code",
        timestamp: (/* @__PURE__ */ new Date()).toISOString()
      });
      return fp;
    }
  }
});

// ../nc-plugin-core/dist/agy.js
var require_agy = __commonJS({
  "../nc-plugin-core/dist/agy.js"(exports2) {
    "use strict";
    Object.defineProperty(exports2, "__esModule", { value: true });
    exports2.detectAgySurface = detectAgySurface;
    exports2.readAgyPrompt = readAgyPrompt;
    exports2.readAgyLastExchange = readAgyLastExchange;
    var fs_1 = require("fs");
    function detectAgySurface(args) {
      const paths = `${args.artifactDirectoryPath ?? ""} ${args.transcriptPath ?? ""}`;
      return paths.includes("antigravity-ide") ? "antigravity-ide" : "antigravity";
    }
    function parseAgyLines(transcriptPath) {
      if (!(0, fs_1.existsSync)(transcriptPath))
        return [];
      try {
        return (0, fs_1.readFileSync)(transcriptPath, "utf8").split("\n").flatMap((line) => {
          const trimmed = line.trim();
          if (!trimmed)
            return [];
          try {
            return [JSON.parse(trimmed)];
          } catch {
            return [];
          }
        });
      } catch {
        return [];
      }
    }
    function readAgyPrompt(transcriptPath) {
      if (!transcriptPath)
        return "";
      const lines = parseAgyLines(transcriptPath);
      for (let i = lines.length - 1; i >= 0; i--) {
        const line = lines[i];
        if (line.type !== "USER_INPUT" || !line.content)
          continue;
        const match = line.content.match(/<USER_REQUEST>([\s\S]*?)<\/USER_REQUEST>/);
        return (match ? match[1] : line.content).trim();
      }
      return "";
    }
    function readAgyLastExchange(transcriptPath) {
      if (!transcriptPath)
        return void 0;
      const lines = parseAgyLines(transcriptPath);
      let response;
      for (let i = lines.length - 1; i >= 0; i--) {
        if (lines[i].type !== "PLANNER_RESPONSE")
          continue;
        const last = lines[i];
        if (!last.content)
          return void 0;
        if (last.tool_calls && last.tool_calls.length > 0)
          return void 0;
        response = last.content;
        break;
      }
      if (!response)
        return void 0;
      const prompt = readAgyPrompt(transcriptPath);
      if (!prompt)
        return void 0;
      return { prompt, response };
    }
  }
});

// ../nc-plugin-core/dist/grok.js
var require_grok = __commonJS({
  "../nc-plugin-core/dist/grok.js"(exports2) {
    "use strict";
    Object.defineProperty(exports2, "__esModule", { value: true });
    exports2.readGrokLastExchange = readGrokLastExchange;
    var fs_1 = require("fs");
    function readGrokLastExchange(transcriptPath) {
      if (!transcriptPath || !(0, fs_1.existsSync)(transcriptPath))
        return void 0;
      let raw;
      try {
        raw = (0, fs_1.readFileSync)(transcriptPath, "utf8");
      } catch {
        return void 0;
      }
      let prompt = "";
      let promptSeen = false;
      const responseParts = [];
      for (const line of raw.split("\n")) {
        const trimmed = line.trim();
        if (!trimmed)
          continue;
        let update;
        try {
          update = JSON.parse(trimmed).params?.update;
        } catch {
          continue;
        }
        if (!update)
          continue;
        const text = update.content?.text ?? "";
        if (update.sessionUpdate === "user_message_chunk") {
          if (responseParts.length > 0) {
            prompt = text;
            responseParts.length = 0;
          } else {
            prompt += text;
          }
          promptSeen = true;
        } else if (update.sessionUpdate === "agent_message_chunk" && promptSeen) {
          responseParts.push(text);
        }
      }
      const response = responseParts.join("").trim();
      prompt = prompt.trim();
      if (!prompt || !response)
        return void 0;
      return { prompt, response };
    }
  }
});

// ../nc-plugin-core/dist/index.js
var require_dist = __commonJS({
  "../nc-plugin-core/dist/index.js"(exports2) {
    "use strict";
    var __createBinding = exports2 && exports2.__createBinding || (Object.create ? function(o, m, k, k2) {
      if (k2 === void 0)
        k2 = k;
      var desc = Object.getOwnPropertyDescriptor(m, k);
      if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
        desc = { enumerable: true, get: function() {
          return m[k];
        } };
      }
      Object.defineProperty(o, k2, desc);
    } : function(o, m, k, k2) {
      if (k2 === void 0)
        k2 = k;
      o[k2] = m[k];
    });
    var __exportStar = exports2 && exports2.__exportStar || function(m, exports3) {
      for (var p in m)
        if (p !== "default" && !Object.prototype.hasOwnProperty.call(exports3, p))
          __createBinding(exports3, m, p);
    };
    Object.defineProperty(exports2, "__esModule", { value: true });
    exports2.recall = recall;
    exports2.store = store;
    __exportStar(require_types(), exports2);
    __exportStar(require_client(), exports2);
    __exportStar(require_config(), exports2);
    __exportStar(require_personas(), exports2);
    __exportStar(require_utils(), exports2);
    __exportStar(require_session(), exports2);
    __exportStar(require_transcript(), exports2);
    __exportStar(require_store_exchange(), exports2);
    __exportStar(require_agy(), exports2);
    __exportStar(require_grok(), exports2);
    var client_1 = require_client();
    var config_1 = require_config();
    var _client = null;
    function getClient() {
      if (!_client) {
        _client = new client_1.NcApiClient((0, config_1.loadConfig)());
      }
      return _client;
    }
    function recall(req) {
      return getClient().recall(req);
    }
    function store(req) {
      return getClient().store(req);
    }
  }
});

// src/hooks/user-prompt-submit.ts
var import_nc_plugin_core2 = __toESM(require_dist());
var fs = __toESM(require("fs"));

// src/hooks/nc-commands.ts
var import_nc_plugin_core = __toESM(require_dist());
var import_fs = require("fs");
async function handleRecall(ctx) {
  const query = ctx.argv.slice(1).join(" ").trim() || ctx.event.prompt;
  let config;
  try {
    config = (0, import_nc_plugin_core.loadConfig)();
  } catch (err) {
    return ncBlock(`[nc-recall] Config error: ${err}
Set NC_PLUGIN_API_KEY first.`);
  }
  const client = new import_nc_plugin_core.NcApiClient(config);
  const state = (0, import_nc_plugin_core.loadPluginSession)(ctx.sessionId);
  let result;
  try {
    result = await client.recall({
      query,
      workspace: ctx.workspace,
      tool: "claude-code",
      max_results: config.maxResults,
      // Force-recall: do NOT exclude seenIds so user gets fresh results on demand
      include_recent_count: 3
    });
  } catch (err) {
    const msg = err instanceof import_nc_plugin_core.NcApiError ? err.message : String(err);
    return ncBlock(`[nc-recall] Recall failed: ${msg}`);
  }
  if (!result.ok || result.skipped) {
    return ncBlock(`[nc-recall] No memories returned (skipped=${result.skipped}).`);
  }
  const memories = result.memories ?? [];
  if (memories.length === 0) {
    return ncBlock("[nc-recall] No relevant memories found.");
  }
  const lines = [`[nc-recall] ${memories.length} memories (forced recall):`];
  for (const mem of memories) {
    const id = mem.id ? `[${mem.id.slice(0, 8)}] ` : "";
    lines.push(`  - ${id}${mem.content.trim()}`);
  }
  lines.push("");
  lines.push(`\u2192 Query used: "${query.slice(0, 120)}"`);
  lines.push(`\u2192 Workspace: ${ctx.workspace}`);
  lines.push(`\u2192 Session turn: ${state.turn}`);
  return ncBlock(lines.join("\n"));
}
async function handleStore(ctx) {
  const text = ctx.argv.slice(1).join(" ").trim();
  if (!text) {
    return ncBlock("[nc-store] Usage: /nc-store <text to store as memory>\nNo text provided.");
  }
  let config;
  try {
    config = (0, import_nc_plugin_core.loadConfig)();
  } catch (err) {
    return ncBlock(`[nc-store] Config error: ${err}
Set NC_PLUGIN_API_KEY first.`);
  }
  const client = new import_nc_plugin_core.NcApiClient(config);
  try {
    const resp = await client.store({
      prompt: `[Manual store via /nc-store]`,
      response_summary: text.slice(0, 2e3),
      workspace: ctx.workspace,
      tool: "claude-code",
      timestamp: (/* @__PURE__ */ new Date()).toISOString()
    });
    return ncBlock(
      `[nc-store] Memory stored successfully.
  ID: ${resp.memory_id ?? "(unknown)"}
  Workspace: ${ctx.workspace}
  Content: "${text.slice(0, 120)}${text.length > 120 ? "\u2026" : ""}"`
    );
  } catch (err) {
    const msg = err instanceof import_nc_plugin_core.NcApiError ? err.message : String(err);
    return ncBlock(`[nc-store] Store failed: ${msg}`);
  }
}
async function handleStatus(ctx) {
  const state = (0, import_nc_plugin_core.loadPluginSession)(ctx.sessionId);
  let periodicTurn = null;
  const safe = ctx.sessionId.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 80);
  const turnPath = `/tmp/nc-turn-${safe}.json`;
  try {
    if ((0, import_fs.existsSync)(turnPath)) {
      const ts = JSON.parse((0, import_fs.readFileSync)(turnPath, "utf8"));
      periodicTurn = ts.turn ?? null;
    }
  } catch {
  }
  let configOk = false;
  let baseUrl = "(unknown)";
  let maxResults = "(unknown)";
  try {
    const cfg = (0, import_nc_plugin_core.loadConfig)();
    configOk = true;
    baseUrl = cfg.baseUrl;
    maxResults = String(cfg.maxResults);
  } catch {
  }
  const everyN = parseInt(process.env.NC_SUMMARY_EVERY_N_TURNS ?? "10", 10) || 10;
  const summaryEnabled = (process.env.NC_SUMMARY_ENABLED ?? "true").trim().toLowerCase() !== "false";
  const hasAnthropicKey = !!process.env.ANTHROPIC_API_KEY?.trim();
  const lines = [
    "[nc-status] Nexus-Catalyst Plugin Status",
    "",
    `  Session ID:        ${ctx.sessionId}`,
    `  Workspace:         ${ctx.workspace}`,
    `  Session turn:      ${state.turn}`,
    `  Seen memory IDs:   ${state.seenIds.length}`,
    `  Last persona:      ${state.lastPersona ?? "(none)"}`,
    `  Session age:       ${Math.round((Date.now() - state.startedAt) / 6e4)}m`,
    "",
    `  NC API configured: ${configOk ? "yes" : "NO \u2014 set NC_PLUGIN_API_KEY"}`,
    `  Base URL:          ${baseUrl}`,
    `  Max results:       ${maxResults}`,
    "",
    `  Periodic summaries:  ${summaryEnabled ? "enabled" : "DISABLED (NC_SUMMARY_ENABLED=false)"}`,
    `  Summary every N:     ${everyN} turns`,
    `  Periodic turn count: ${periodicTurn !== null ? String(periodicTurn) : "(no file yet)"}`,
    `  Next summary at:     ${periodicTurn !== null ? String(Math.ceil((periodicTurn + 1) / everyN) * everyN) : `turn ${everyN}`}`,
    `  Haiku model:         ${process.env.NC_HAIKU_MODEL ?? "claude-haiku-4-5 (default)"}`,
    `  ANTHROPIC_API_KEY:   ${hasAnthropicKey ? "set" : "NOT SET \u2014 periodic summaries will skip"}`
  ];
  return ncBlock(lines.join("\n"));
}
async function handleHelp(_ctx) {
  const lines = [
    "[nc-help] Available /nc-* commands:",
    ""
  ];
  for (const [name, def] of Object.entries(COMMANDS)) {
    lines.push(`  /${name}`);
    lines.push(`    Usage: ${def.usage}`);
    lines.push(`    ${def.description}`);
    lines.push("");
  }
  lines.push("All commands inject their output as context for this turn.");
  lines.push("Normal memory recall is skipped when a /nc-* command is detected.");
  return ncBlock(lines.join("\n"));
}
var COMMANDS = {
  "nc-recall": {
    description: "Force an immediate memory recall (bypasses seen-ID dedup).",
    usage: "/nc-recall [optional query text]",
    handler: handleRecall
  },
  "nc-store": {
    description: "Store user-provided text as a memory right now.",
    usage: "/nc-store <text to store>",
    handler: handleStore
  },
  "nc-status": {
    description: "Show turn count, session state, config, and periodic-summary settings.",
    usage: "/nc-status",
    handler: handleStatus
  },
  "nc-help": {
    description: "List all /nc-* commands.",
    usage: "/nc-help",
    handler: handleHelp
  }
};
async function dispatchNcCommand(query, event) {
  if (!query.startsWith("/nc-"))
    return null;
  const workspace = (0, import_nc_plugin_core.findProjectSlug)(event.cwd ?? process.cwd());
  const sessionId = event.session_id ?? "default";
  const rawCommand = query.slice(1);
  const argv = rawCommand.split(/\s+/);
  const commandName = argv[0];
  const ctx = {
    event,
    rawCommand,
    argv,
    workspace,
    sessionId
  };
  const def = COMMANDS[commandName];
  if (!def) {
    const known = Object.keys(COMMANDS).map((k) => `/${k}`).join(", ");
    return ncBlock(
      `[nc-plugin] Unknown command: /${commandName}
Known commands: ${known}
Try /nc-help for usage.`
    );
  }
  try {
    return await def.handler(ctx);
  } catch (err) {
    return ncBlock(`[nc-plugin/${commandName}] Unexpected error: ${err}`);
  }
}
function ncBlock(content) {
  return `<nc-context>
${content}
</nc-context>
`;
}

// src/hooks/user-prompt-submit.ts
var DEBUG_LOG = process.env.NC_HOOK_DEBUG ? "/tmp/nc-hook-debug.log" : null;
function dbg(msg, data) {
  if (!DEBUG_LOG)
    return;
  const ts = (/* @__PURE__ */ new Date()).toISOString();
  const line = data !== void 0 ? `${ts} ${msg}
${JSON.stringify(data, null, 2)}
` : `${ts} ${msg}
`;
  fs.appendFileSync(DEBUG_LOG, line);
}
function readStdin() {
  return new Promise((resolve) => {
    let data = "";
    process.stdin.setEncoding("utf8");
    process.stdin.on("data", (chunk) => {
      data += chunk;
    });
    process.stdin.on("end", () => resolve(data.trim()));
    process.stdin.on("error", () => resolve(""));
    setTimeout(() => resolve(data.trim()), 3e3).unref();
  });
}
async function main() {
  const raw = await readStdin();
  if (!raw)
    process.exit(0);
  let event;
  try {
    event = JSON.parse(raw);
  } catch {
    process.exit(0);
  }
  const grokShaped = event;
  if (grokShaped.hookEventName || grokShaped.workspaceRoot)
    process.exit(0);
  const workspace = (0, import_nc_plugin_core2.findProjectSlug)(event.cwd ?? process.cwd());
  const query = event.prompt?.trim();
  const sessionId = event.session_id ?? "default";
  if (!query)
    process.exit(0);
  if (query.startsWith("/nc-")) {
    dbg(`[command] detected nc command: ${query.slice(0, 80)}`);
    const output = await dispatchNcCommand(query, event);
    if (output !== null) {
      process.stdout.write(output);
      process.exit(0);
    }
  }
  if ((0, import_nc_plugin_core2.isHookDisabled)())
    process.exit(0);
  let config;
  try {
    config = (0, import_nc_plugin_core2.loadConfig)();
  } catch {
    process.exit(0);
  }
  const state = (0, import_nc_plugin_core2.loadPluginSession)(sessionId);
  dbg(`[session] id=${sessionId} turn=${state.turn} seenIds=${state.seenIds.length}`);
  const client = new import_nc_plugin_core2.NcApiClient(config);
  const storePromise = event.transcript_path ? (0, import_nc_plugin_core2.storeLastExchange)({
    client,
    lines: (0, import_nc_plugin_core2.readTranscriptLines)(event.transcript_path),
    workspace,
    lastStoredFingerprint: state.lastStoredFingerprint
  }).catch((err) => {
    dbg(`[store-prev] failed: ${err}`);
    return void 0;
  }) : Promise.resolve(void 0);
  const persist = (patch, fp) => {
    (0, import_nc_plugin_core2.savePluginSession)(sessionId, {
      ...state,
      ...patch,
      lastStoredFingerprint: fp ?? state.lastStoredFingerprint
    });
  };
  if ((0, import_nc_plugin_core2.isTrivialQuery)(query)) {
    persist({}, await storePromise);
    process.exit(0);
  }
  const isSessionStart = state.turn === 0;
  const includeRecent = isSessionStart ? 3 : 0;
  let result;
  try {
    dbg(`[recall] query length=${query.length} exclude_ids=${state.seenIds.length} include_recent=${includeRecent}`);
    const t0 = Date.now();
    result = await client.recall({
      query,
      workspace,
      tool: "claude-code",
      max_results: config.maxResults,
      exclude_ids: state.seenIds.length > 0 ? state.seenIds : void 0,
      include_recent_count: includeRecent > 0 ? includeRecent : void 0
    });
    dbg(`[recall] completed in ${Date.now() - t0}ms memories=${result.memories?.length ?? 0}`);
  } catch (err) {
    if (err instanceof import_nc_plugin_core2.NcApiError) {
      process.stderr.write(`[nc-plugin] recall failed: ${err.message}
`);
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
  const injectRole = !(0, import_nc_plugin_core2.isPersonaSuppressed)() && (state.turn === 0 || personaName !== state.lastPersona);
  const block = (0, import_nc_plugin_core2.formatContextBlock)(result.memories, personaHint, personaName, injectRole);
  dbg(`[recall] injecting ${result.memories.length} memories injectRole=${injectRole} persona=${personaName ?? "none"}`);
  const newIds = result.memories.map((m) => m.id).filter(Boolean);
  persist(
    {
      seenIds: (0, import_nc_plugin_core2.capSeenIds)([.../* @__PURE__ */ new Set([...state.seenIds, ...newIds])]),
      lastPersona: personaName ?? state.lastPersona,
      turn: state.turn + 1,
      startedAt: state.startedAt
    },
    storedFp
  );
  process.stdout.write(block);
  process.exit(0);
}
main().catch((err) => {
  process.stderr.write(`[nc-plugin] unexpected error: ${err}
`);
  process.exit(0);
});
