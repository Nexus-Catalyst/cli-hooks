/**
 * Safe read/write of ~/.claude/settings.json with deep-merge and rollback.
 *
 * Contract (matches hooks.json safety contract in ARD §7.4):
 *   read → parse defensively → deep-merge NC entries → write
 *   uninstall: read → remove only NC entries → write
 */

import { readFileSync, writeFileSync, existsSync, copyFileSync } from 'fs';
import { join } from 'path';
import { homedir } from 'os';

const NC_HOOK_MARKER = '__nc_plugin__';

export interface CcSettings {
  hooks?: Record<string, CcHookMatcher[]>;
  env?: Record<string, string>;
  [key: string]: unknown;
}

interface CcHookMatcher {
  matcher?: string;
  hooks: CcHookEntry[];
  [key: string]: unknown;
}

interface CcHookEntry {
  type: 'command';
  command: string;
  [key: string]: unknown;
}

export function getSettingsPath(): string {
  return join(homedir(), '.claude', 'settings.json');
}

export function readSettings(settingsPath: string): CcSettings {
  if (!existsSync(settingsPath)) return {};

  const raw = readFileSync(settingsPath, 'utf8').trim();
  if (!raw) return {};

  try {
    return JSON.parse(raw) as CcSettings;
  } catch (err) {
    throw new Error(
      `settings.json has a syntax error — not modifying it.\n` +
      `Fix it manually first: ${settingsPath}\n` +
      `Parse error: ${err}`
    );
  }
}

export function writeSettings(settingsPath: string, settings: CcSettings): void {
  const backupPath = `${settingsPath}.nc-backup`;
  if (existsSync(settingsPath)) {
    copyFileSync(settingsPath, backupPath);
  }
  writeFileSync(settingsPath, JSON.stringify(settings, null, 2) + '\n', 'utf8');
}

export function mergeNcHooks(
  settings: CcSettings,
  recallHookPath: string,
  stopHookPath: string,
  stopPeriodicHookPath?: string,
): CcSettings {
  const hooks = settings.hooks ?? {};

  const recallEntry: CcHookMatcher = {
    matcher: '',
    [NC_HOOK_MARKER]: true,
    hooks: [{ type: 'command', command: `node "${recallHookPath}"` }],
  };

  const stopEntry: CcHookMatcher = {
    matcher: '',
    [NC_HOOK_MARKER]: true,
    hooks: [{ type: 'command', command: `node "${stopHookPath}"` }],
  };

  const stopHookEntries: CcHookMatcher[] = [stopEntry];
  if (stopPeriodicHookPath) {
    const stopPeriodicEntry: CcHookMatcher = {
      matcher: '',
      [NC_HOOK_MARKER]: true,
      hooks: [{ type: 'command', command: `node "${stopPeriodicHookPath}"` }],
    };
    stopHookEntries.push(stopPeriodicEntry);
  }

  return {
    ...settings,
    hooks: {
      ...hooks,
      UserPromptSubmit: [
        ...(hooks.UserPromptSubmit ?? []).filter((m) => !(m as Record<string, unknown>)[NC_HOOK_MARKER]),
        recallEntry,
      ],
      Stop: [
        ...(hooks.Stop ?? []).filter((m) => !(m as Record<string, unknown>)[NC_HOOK_MARKER]),
        ...stopHookEntries,
      ],
    },
  };
}

export function mergeNcEnv(settings: CcSettings, apiKey: string, apiBaseUrl?: string): CcSettings {
  const env = settings.env ?? {};
  return {
    ...settings,
    env: {
      ...env,
      NC_PLUGIN_API_KEY: apiKey,
      ...(apiBaseUrl ? { NC_API_BASE_URL: apiBaseUrl } : {}),
    },
  };
}

export function removeNcHooks(settings: CcSettings): CcSettings {
  if (!settings.hooks) return settings;

  const cleaned: Record<string, CcHookMatcher[]> = {};
  for (const [event, matchers] of Object.entries(settings.hooks)) {
    const remaining = matchers.filter((m) => !(m as Record<string, unknown>)[NC_HOOK_MARKER]);
    if (remaining.length > 0) {
      cleaned[event] = remaining;
    }
  }

  return { ...settings, hooks: cleaned };
}
