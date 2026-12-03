/**
 * SQLite (better-sqlite3), owner: track TIME. DATABASE_PATH.
 * HTTP cache keyed by hash(endpoint + params + simulated date). DEMO_MODE:
 *   live   → real call, no write; record → real call + write; cached → read only (miss = error).
 * Tables: http_cache, accounts, agent_configs, runs, tool_calls, decisions, proof_checks, reports,
 *         autopilot_sessions, webhook_events (dedup by CREEM event id), first_seen (entity → first capture).
 */
export async function cached<T>(_key: string, _fn: () => Promise<T>): Promise<T> {
  throw new Error("TODO(TIME)");
}
