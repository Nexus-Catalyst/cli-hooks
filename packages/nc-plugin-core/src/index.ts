export * from './types';
export * from './client';
export * from './config';
export * from './personas';
export * from './utils';
export * from './session';
export * from './transcript';
export * from './store-exchange';
export * from './agy';
export * from './grok';

import { NcApiClient } from './client';
import { loadConfig } from './config';
import type { RecallRequest, StoreRequest } from './types';

let _client: NcApiClient | null = null;

function getClient(): NcApiClient {
  if (!_client) {
    _client = new NcApiClient(loadConfig());
  }
  return _client;
}

export function recall(req: RecallRequest) {
  return getClient().recall(req);
}

export function store(req: StoreRequest) {
  return getClient().store(req);
}
