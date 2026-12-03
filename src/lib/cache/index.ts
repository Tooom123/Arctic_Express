/**
 * Cache SQLite (better-sqlite3) — clé = hash(endpoint + params). DEMO_MODE :
 *   live   → appel réel, pas d'écriture ; record → appel réel + écriture ; cached → lecture seule (miss = erreur).
 * Tables prévues : keenable_cache, traces, reports, accounts, webhook_events (dédoublonnage), prospector_journal.
 */
export async function cached<T>(_key: string, _fn: () => Promise<T>): Promise<T> {
  throw new Error("TODO");
}
