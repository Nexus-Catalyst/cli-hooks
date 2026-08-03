/**
 * Condensed persona → role registry.
 *
 * Each entry carries enough role context to frame a session without requiring
 * a get_persona_definition() tool call. The `summary` is injected once per
 * session (or when the persona changes) and never repeated.
 *
 * Summaries are intentionally short: 1-2 sentences of framing lens + 1 line
 * of signature behavior. Long-form role files live in _aiAgents/roles/.
 */
export interface PersonaEntry {
    roleId: number;
    fullName: string;
    role: string;
    /** 2-3 sentence role lens injected into context on session start. */
    summary: string;
}
export declare const PERSONAS: Record<string, PersonaEntry>;
//# sourceMappingURL=personas.d.ts.map