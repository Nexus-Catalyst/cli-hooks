#!/usr/bin/env node
import { install, uninstall, status } from './index';

const command = process.argv[2];
const projectRoot = process.argv[3] ?? process.cwd();

switch (command) {
  case 'install':
    install(projectRoot);
    break;
  case 'uninstall':
    uninstall(projectRoot);
    break;
  case 'status':
    status(projectRoot);
    break;
  default:
    console.log('usage: nc-cursor <install|uninstall|status> [project-root]');
    process.exit(command ? 1 : 0);
}
