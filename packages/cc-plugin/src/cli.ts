import { install } from './install';
import { uninstall } from './uninstall';

const [, , command] = process.argv;

switch (command) {
  case 'install':
    try {
      install();
    } catch (err) {
      console.error('Install failed:', err instanceof Error ? err.message : err);
      process.exit(1);
    }
    break;

  case 'uninstall':
    try {
      uninstall();
    } catch (err) {
      console.error('Uninstall failed:', err instanceof Error ? err.message : err);
      process.exit(1);
    }
    break;

  case 'set-key':
    setKeyCommand();
    break;

  case 'status':
    statusCommand();
    break;

  default:
    printHelp();
    process.exit(command ? 1 : 0);
}

function setKeyCommand(): void {
  const key = process.argv[3];
  if (!key) {
    console.error('Usage: nc-cc set-key <your-plugin-key>');
    console.error('Get your key at: https://app.nexus-catalyst.com/dashboard/account?tab=api-keys');
    process.exit(1);
  }

  const { writeSharedConfig, getNcConfigPath } = require('@nexus-catalyst/nc-plugin-core') as typeof import('@nexus-catalyst/nc-plugin-core');
  const { getSettingsPath, readSettings, writeSettings, mergeNcEnv } = require('./settings') as typeof import('./settings');

  // 1. Write to shared config (~/.nexus-catalyst/config.json) — readable by all NC tool plugins
  writeSharedConfig({ apiKey: key });
  console.log('✓ Key saved to', getNcConfigPath());

  // 2. Mirror into ~/.claude/settings.json env block — CC passes this to hook processes as env var
  const settingsPath = getSettingsPath();
  const settings = readSettings(settingsPath);
  const updated = mergeNcEnv(settings, key);
  writeSettings(settingsPath, updated);
  console.log('✓ Key mirrored to', settingsPath, '(Claude Code env block)');

  console.log('');
  console.log('  One key works across all NC tool plugins (Cursor, Codex, Gemini, etc.)');
  console.log('  No shell export needed.');
  console.log('');
  console.log('Run `nc-cc status` to verify.');
}

function statusCommand(): void {
  const { existsSync } = require('fs') as typeof import('fs');
  const { getSettingsPath, readSettings } = require('./settings') as typeof import('./settings');

  const settingsPath = getSettingsPath();
  if (!existsSync(settingsPath)) {
    console.log('Not installed (settings.json not found)');
    return;
  }

  try {
    const settings = readSettings(settingsPath);
    const hooks = settings.hooks ?? {};
    const hasRecall = (hooks.UserPromptSubmit ?? []).some(
      (m) => (m as Record<string, unknown>)['__nc_plugin__']
    );
    const hasStop = (hooks.Stop ?? []).some(
      (m) => (m as Record<string, unknown>)['__nc_plugin__']
    );

    if (hasRecall && hasStop) {
      console.log('✓ Installed — UserPromptSubmit (recall) and Stop (store) hooks active');
    } else {
      console.log('⚠ Partially installed:');
      console.log('  UserPromptSubmit hook:', hasRecall ? 'present' : 'missing');
      console.log('  Stop hook:', hasStop ? 'present' : 'missing');
      console.log('Run `nc-cc install` to fix.');
    }

    const apiKey = process.env.NC_PLUGIN_API_KEY;
    const { readSharedConfig, getNcConfigPath } = require('@nexus-catalyst/nc-plugin-core') as typeof import('@nexus-catalyst/nc-plugin-core');
    const shared = readSharedConfig();
    if (apiKey) {
      console.log('NC_PLUGIN_API_KEY: (set via env)');
    } else if (shared.apiKey) {
      console.log('NC_PLUGIN_API_KEY: (set via', getNcConfigPath() + ')');
    } else {
      console.log('NC_PLUGIN_API_KEY: (not set — run `nc-cc set-key "nc_pk_live_..."`)');
    }
  } catch (err) {
    console.error('Could not read settings:', err instanceof Error ? err.message : err);
  }
}

function printHelp(): void {
  console.log(`
Nexus-Catalyst Claude Code Plugin

Usage:
  nc-cc install            Register NC memory hooks in ~/.claude/settings.json
  nc-cc set-key <key>      Save your plugin API key into settings.json
  nc-cc uninstall          Remove NC hooks (leaves all other hooks intact)
  nc-cc status             Show current installation state

Quick start:
  nc-cc install
  nc-cc set-key "nc_pk_live_..."

The key is stored in settings.json and scoped to Claude Code — no shell
export needed. One key works across all NC tool plugins (Cursor, Codex, etc.)

Get your key at: https://app.nexus-catalyst.com/dashboard/account?tab=api-keys

Optional env (set via nc-cc set-key or directly in settings.json):
  NC_PLUGIN_API_KEY    Your NC plugin key (required for hooks to fire)
  NC_API_BASE_URL      Defaults to https://mcp.nexus-catalyst.com
  NC_MAX_RESULTS       Max memories injected per turn (default: 5)
`);
}
