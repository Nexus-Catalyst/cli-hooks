import { NcConfig } from './types';
export interface NcSharedConfig {
    apiKey?: string;
    baseUrl?: string;
    maxResults?: number;
}
export declare function getNcConfigPath(): string;
export declare function readSharedConfig(): NcSharedConfig;
export declare function writeSharedConfig(updates: NcSharedConfig): void;
export declare function loadConfig(): NcConfig;
//# sourceMappingURL=config.d.ts.map