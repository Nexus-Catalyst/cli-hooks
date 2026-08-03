import { NcApiClient } from './client';
import { TranscriptLine } from './transcript';
/** Stable identity for an exchange, keyed on the user prompt text. */
export declare function exchangeFingerprint(prompt: string): string;
/**
 * Store the last complete exchange found in `lines`, deduped by prompt
 * fingerprint so UserPromptSubmit(N+1) and SessionEnd never double-store the
 * same turn (Stop-time transcript reads race CC's flush, so storage
 * happens at the next event instead, when the prior turn is complete by
 * construction).
 *
 * Returns the new fingerprint when a store happened, undefined otherwise.
 */
export declare function storeLastExchange(opts: {
    client: NcApiClient;
    lines: TranscriptLine[];
    workspace: string;
    lastStoredFingerprint?: string;
}): Promise<string | undefined>;
//# sourceMappingURL=store-exchange.d.ts.map