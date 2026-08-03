#!/usr/bin/env node
import { install, uninstall, status, printConfig } from './index';

const command = process.argv[2];
const projectRoot = process.argv[3] ?? process.cwd();

switch (command) {
  case 'install': install(projectRoot); break;
  case 'uninstall': uninstall(projectRoot); break;
  case 'status': status(projectRoot); break;
  case 'print-config': printConfig(); break;
  default:
    console.log('usage: nc-codex <install|uninstall|status|print-config> [project-root]');
    process.exit(command ? 1 : 0);
}
