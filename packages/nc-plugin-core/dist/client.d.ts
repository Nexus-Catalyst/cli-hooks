import { NcConfig, RecallRequest, RecallResponse, StoreRequest, StoreResponse } from './types';
export declare class NcApiClient {
    private config;
    constructor(config: NcConfig);
    recall(req: RecallRequest): Promise<RecallResponse>;
    store(req: StoreRequest): Promise<StoreResponse>;
    private post;
}
export declare class NcApiError extends Error {
    readonly statusCode: number;
    constructor(message: string, statusCode: number);
}
//# sourceMappingURL=client.d.ts.map