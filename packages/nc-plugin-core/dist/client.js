"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.NcApiError = exports.NcApiClient = void 0;
const REQUEST_TIMEOUT_MS = 15000;
class NcApiClient {
    config;
    constructor(config) {
        this.config = config;
    }
    async recall(req) {
        return this.post('/api/v1/hook/recall', req);
    }
    async store(req) {
        return this.post('/api/v1/hook/store', req);
    }
    async post(path, body) {
        const url = `${this.config.baseUrl}${path}`;
        let res;
        try {
            res = await fetch(url, {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${this.config.apiKey}`,
                    'Content-Type': 'application/json',
                    'X-NC-Plugin-Version': this.config.pluginVersion,
                },
                body: JSON.stringify(body),
                signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
            });
        }
        catch (err) {
            // Network error or timeout — fail silently so hooks never block the model
            const msg = err instanceof Error ? err.message : String(err);
            throw new NcApiError(`NC API unreachable: ${msg}`, 0);
        }
        if (!res.ok) {
            let detail = '';
            try {
                const json = await res.json();
                detail = json.error ?? '';
            }
            catch {
                // ignore parse error on error body
            }
            throw new NcApiError(`NC API ${res.status}: ${detail || res.statusText}`, res.status);
        }
        return res.json();
    }
}
exports.NcApiClient = NcApiClient;
class NcApiError extends Error {
    statusCode;
    constructor(message, statusCode) {
        super(message);
        this.statusCode = statusCode;
        this.name = 'NcApiError';
    }
}
exports.NcApiError = NcApiError;
//# sourceMappingURL=client.js.map