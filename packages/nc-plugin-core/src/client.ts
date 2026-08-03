import { NcConfig, RecallRequest, RecallResponse, StoreRequest, StoreResponse } from './types';

const REQUEST_TIMEOUT_MS = 15000;

export class NcApiClient {
  constructor(private config: NcConfig) {}

  async recall(req: RecallRequest): Promise<RecallResponse> {
    return this.post<RecallResponse>('/api/v1/hook/recall', req);
  }

  async store(req: StoreRequest): Promise<StoreResponse> {
    return this.post<StoreResponse>('/api/v1/hook/store', req);
  }

  private async post<T>(path: string, body: unknown): Promise<T> {
    const url = `${this.config.baseUrl}${path}`;
    let res: Response;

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
    } catch (err) {
      // Network error or timeout — fail silently so hooks never block the model
      const msg = err instanceof Error ? err.message : String(err);
      throw new NcApiError(`NC API unreachable: ${msg}`, 0);
    }

    if (!res.ok) {
      let detail = '';
      try {
        const json = await res.json() as { error?: string };
        detail = json.error ?? '';
      } catch {
        // ignore parse error on error body
      }
      throw new NcApiError(`NC API ${res.status}: ${detail || res.statusText}`, res.status);
    }

    return res.json() as Promise<T>;
  }
}

export class NcApiError extends Error {
  constructor(message: string, public readonly statusCode: number) {
    super(message);
    this.name = 'NcApiError';
  }
}
