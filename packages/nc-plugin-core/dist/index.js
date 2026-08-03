"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __exportStar = (this && this.__exportStar) || function(m, exports) {
    for (var p in m) if (p !== "default" && !Object.prototype.hasOwnProperty.call(exports, p)) __createBinding(exports, m, p);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.recall = recall;
exports.store = store;
__exportStar(require("./types"), exports);
__exportStar(require("./client"), exports);
__exportStar(require("./config"), exports);
__exportStar(require("./personas"), exports);
__exportStar(require("./utils"), exports);
__exportStar(require("./session"), exports);
__exportStar(require("./transcript"), exports);
__exportStar(require("./store-exchange"), exports);
__exportStar(require("./agy"), exports);
__exportStar(require("./grok"), exports);
const client_1 = require("./client");
const config_1 = require("./config");
let _client = null;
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
//# sourceMappingURL=index.js.map