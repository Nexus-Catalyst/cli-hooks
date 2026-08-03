import { existsSync } from 'fs';
import { getSettingsPath, readSettings, writeSettings, removeNcHooks } from './settings';

export function uninstall(): void {
  const settingsPath = getSettingsPath();

  if (!existsSync(settingsPath)) {
    console.log('No settings.json found — nothing to uninstall.');
    return;
  }

  const settings = readSettings(settingsPath);
  const updated = removeNcHooks(settings);
  writeSettings(settingsPath, updated);

  console.log('✓ Nexus-Catalyst hooks removed from', settingsPath);
  console.log('  All other hooks were left intact.');
}
