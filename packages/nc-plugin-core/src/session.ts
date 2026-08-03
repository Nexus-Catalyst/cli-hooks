import {
  existsSync,
  readFileSync,
  writeFileSync,
  mkdirSync,
  openSync,
  closeSync,
  statSync,
  unlinkSync,
} from 'fs';
import { join } from 'path';
import { homedir } from 'os';

export interface PluginSession {
  /** Memory IDs already injected into this session. */
  seenIds: string[];
  /** Last persona name injected (e.g. "riley") — undefined means none yet. */
  lastPersona: string | undefined;
  turn: number;
  startedAt: number;
  /**
   * Fingerprint (prompt hash) of the last exchange stored to NC, shared
   * across hooks so UserPromptSubmit(N+1) and SessionEnd never double-store
   * the same turn.
   */
  lastStoredFingerprint?: string;
  /**
   * Fingerprint of the prompt the last recall ran on. agy re-invokes the model
   * after tool calls and fires PreInvocation each time, so one user prompt can
   * reach the hook several times — this keeps it to one recall per prompt.
   */
  lastRecalledFingerprint?: string;
  /**
   * Highest agy invocationNum seen in this session. agy counts invocations
   * within a chat and restarts the count on a new one while REUSING the
   * conversationId (observed in the IDE Agent Window), so a drop is the only
   * signal that a new chat began.
   */
  lastInvocationNum?: number;
}

/**
 * Cap on injected-memory ids carried in a session. exclude_ids tells the server
 * what the model has already seen so it can send replacements; left unbounded on
 * a long-lived conversation it eventually excludes everything worth recalling.
 */
export const MAX_SEEN_IDS = 40;

/** Keep the most recently injected ids, discarding the oldest. */
export function capSeenIds(ids: string[]): string[] {
  return ids.slice(-MAX_SEEN_IDS);
}

const SESSION_TTL_MS = 24 * 60 * 60 * 1000;

function sessionDir(): string {
  return join(homedir(), '.cache', 'nc-plugin', 'sessions');
}

function sessionPath(sessionId: string): string {
  const safe = sessionId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80);
  return join(sessionDir(), `${safe}.json`);
}

function fresh(): PluginSession {
  return { seenIds: [], lastPersona: undefined, turn: 0, startedAt: Date.now() };
}

export function loadPluginSession(sessionId: string): PluginSession {
  try {
    const p = sessionPath(sessionId);
    if (!existsSync(p)) return fresh();
    const state = JSON.parse(readFileSync(p, 'utf8')) as PluginSession;
    if (Date.now() - state.startedAt > SESSION_TTL_MS) return fresh();
    return state;
  } catch {
    return fresh();
  }
}

export function savePluginSession(sessionId: string, state: PluginSession): void {
  try {
    const dir = sessionDir();
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
    writeFileSync(sessionPath(sessionId), JSON.stringify(state), 'utf8');
  } catch {
    // Non-fatal — worst case is repeated injection next turn.
  }
}

const CLAIM_TTL_MS = 60 * 60 * 1000;

function claimPath(key: string): string {
  const safe = key.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return join(homedir(), '.cache', 'nc-plugin', 'claims', `${safe}.claim`);
}

/**
 * Claim one hook event so exactly one process acts on it, even when several
 * fire concurrently. A user who runs both the Antigravity IDE and the CLI has
 * the plugin registered at two scopes, and agy runs *both* copies of the hook
 * for the same turn — without this, the turn is recalled twice and stored twice
 * (duplicate memory rows plus a double summarization enqueue).
 *
 * Atomicity comes from O_EXCL create, which is atomic on Linux, macOS and
 * Windows alike. Fails *open* (returns true) on any unexpected error: a
 * duplicate memory is a far cheaper failure than a silently dropped one.
 */
export function claimOnce(key: string): boolean {
  const path = claimPath(key);
  try {
    mkdirSync(join(homedir(), '.cache', 'nc-plugin', 'claims'), { recursive: true });

    // A claim left behind by a crashed process must not wedge this key forever.
    try {
      if (Date.now() - statSync(path).mtimeMs > CLAIM_TTL_MS) unlinkSync(path);
    } catch {
      // no stale claim to clear
    }

    closeSync(openSync(path, 'wx'));
    return true;
  } catch (err) {
    if ((err as NodeJS.ErrnoException)?.code === 'EEXIST') return false;
    return true;
  }
}
