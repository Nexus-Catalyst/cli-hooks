#!/usr/bin/env node
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const index_1 = require("./index");
const command = process.argv[2];
const projectRoot = process.argv[3] ?? process.cwd();
switch (command) {
    case 'install':
        (0, index_1.install)(projectRoot);
        break;
    case 'uninstall':
        (0, index_1.uninstall)(projectRoot);
        break;
    case 'status':
        (0, index_1.status)(projectRoot);
        break;
    case 'print-config':
        (0, index_1.printConfig)();
        break;
    default:
        console.log('usage: nc-codex <install|uninstall|status|print-config> [project-root]');
        process.exit(command ? 1 : 0);
}
//# sourceMappingURL=cli.js.map