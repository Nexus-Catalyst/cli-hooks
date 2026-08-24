import { resolve, dirname } from 'path';
import { existsSync, mkdirSync } from 'fs';
import { getSettingsPath, readSettings, writeSettings, mergeNcHooks } from './settings';

export function install(): void {
  // Resolve hook script paths relative to this file's compiled location.
  // After build: dist/cli.js → dist/hooks/user-prompt-submit.js
  const distDir = dirname(resolve(__filename));
  const recallHook = resolve(distDir, 'hooks', 'user-prompt-submit.js');
  const stopHook = resolve(distDir, 'hooks', 'stop.js');
  const stopPeriodicHook = resolve(distDir, 'hooks', 'stop-periodic.js');

  for (const hookPath of [recallHook, stopHook, stopPeriodicHook]) {
    if (!existsSync(hookPath)) {
      throw new Error(`Hook script not found: ${hookPath}\nRun 'npm run build' first.`);
    }
  }

  const settingsPath = getSettingsPath();
  const settingsDir = dirname(settingsPath);

  if (!existsSync(settingsDir)) {
    mkdirSync(settingsDir, { recursive: true });
  }

  const settings = readSettings(settingsPath);
  const updated = mergeNcHooks(settings, recallHook, stopHook, stopPeriodicHook);
  writeSettings(settingsPath, updated);

  console.log('✓ Nexus-Catalyst hooks installed in', settingsPath);
  console.log('');
  console.log('Next: save your plugin key (one key works for all NC tool plugins):');
  console.log('  nc-cc set-key "nc_pk_live_..."');
  console.log('');
  console.log('Get your key at: https://app.nexus-catalyst.com/dashboard/account?tab=api-keys');
}
