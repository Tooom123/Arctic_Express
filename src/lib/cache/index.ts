import Database from "better-sqlite3";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { config } from "../config";

let connection: Database.Database | undefined;
export function database() {
  if (connection) return connection;
  mkdirSync(dirname(config.DATABASE_PATH), { recursive: true });
  const db = new Database(config.DATABASE_PATH);
  db.pragma("journal_mode = WAL");
  db.pragma("busy_timeout = 5000");
  for (const table of [
    "http_cache",
    "tool_calls",
    "decisions",
    "proof_checks",
    "first_seen",
  ]) {
    db.exec(
      `CREATE TABLE IF NOT EXISTS ${table} (id TEXT PRIMARY KEY, payload TEXT NOT NULL)`,
    );
  }
  db.exec(
    "CREATE TABLE IF NOT EXISTS evidence(run TEXT, day TEXT, url TEXT, payload TEXT NOT NULL, PRIMARY KEY(run,day,url))",
  );
  db.exec(
    "CREATE UNIQUE INDEX IF NOT EXISTS one_decision ON decisions(json_extract(payload,'$.runId'),json_extract(payload,'$.simDate'),json_extract(payload,'$.itemId'))",
  );
  db.exec(
    "CREATE INDEX IF NOT EXISTS tool_calls_run ON tool_calls(json_extract(payload,'$.runId'))",
  );
  connection = db;
  return db;
}

const pending = new Map<string, Promise<unknown>>();
/**
 * DEMO_MODE live: no cache, EXCEPT `immutable` answers (the archive as it was on a past date never changes),
 * which are cached in every mode: reruns of the same period (autopilot iterations, holdout replays) cost nothing.
 */
export async function cached<T>(key: string, fn: () => Promise<T>, opts: { immutable?: boolean } = {}): Promise<T> {
  if (config.DEMO_MODE === "live" && !opts.immutable) return fn();
  const db = database();
  const row = db
    .prepare("SELECT payload FROM http_cache WHERE id=?")
    .get(key) as { payload: string } | undefined;
  if (row) return JSON.parse(row.payload) as T;
  if (config.DEMO_MODE === "cached") throw new Error("offline_cache_miss");
  const existing = pending.get(key);
  if (existing) return existing as Promise<T>;
  const request = fn()
    .then((value) => {
      db.prepare("INSERT OR REPLACE INTO http_cache VALUES (?,?)").run(
        key,
        JSON.stringify(value),
      );
      return value;
    })
    .finally(() => pending.delete(key));
  pending.set(key, request);
  return request;
}
