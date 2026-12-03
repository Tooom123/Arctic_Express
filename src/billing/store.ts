/**
 * Billing persistence (owner: MONEY). Own tables in the shared SQLite file (DATABASE_PATH), prefixed billing_*,
 * so track TIME's src/lib/cache can evolve independently. WAL mode: several connections to one file are fine.
 */
import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { config } from "@/lib/config";

let db: Database.Database | null = null;

export function billingDb(): Database.Database {
  if (db) return db;
  const file = config.DATABASE_PATH;
  fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
  db = new Database(file);
  db.pragma("journal_mode = WAL");
  db.pragma("busy_timeout = 5000");
  db.exec(`
    CREATE TABLE IF NOT EXISTS billing_accounts (
      id TEXT PRIMARY KEY,
      kind TEXT NOT NULL,
      label TEXT,
      api_key_hash TEXT NOT NULL UNIQUE,
      creem_customer_id TEXT,
      creem_credits_account_id TEXT,
      daily_cap INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS billing_reservations (
      idempotency_key TEXT NOT NULL,
      account_id TEXT NOT NULL,
      run_id TEXT NOT NULL,
      reserved INTEGER NOT NULL,
      reserve_tx TEXT,
      charged INTEGER,
      refund_tx TEXT,
      status TEXT NOT NULL,            -- reserved | settled | reversed
      created_at TEXT NOT NULL,
      settled_at TEXT,
      PRIMARY KEY (account_id, idempotency_key)
    );
    CREATE UNIQUE INDEX IF NOT EXISTS billing_reservations_run ON billing_reservations(run_id);
    CREATE TABLE IF NOT EXISTS billing_spend (
      account_id TEXT NOT NULL,
      day TEXT NOT NULL,
      credits INTEGER NOT NULL,
      PRIMARY KEY (account_id, day)
    );
    CREATE TABLE IF NOT EXISTS billing_webhook_events (
      event_id TEXT PRIMARY KEY,
      event_type TEXT NOT NULL,
      received_at TEXT NOT NULL,
      result TEXT
    );
    CREATE TABLE IF NOT EXISTS billing_checkouts (
      checkout_id TEXT PRIMARY KEY,
      account_id TEXT NOT NULL,
      pack TEXT NOT NULL,
      checkout_url TEXT NOT NULL,
      status TEXT NOT NULL,            -- open | completed
      created_at TEXT NOT NULL,
      completed_at TEXT
    );
    CREATE TABLE IF NOT EXISTS billing_certificates (
      run_id TEXT PRIMARY KEY,
      summary TEXT NOT NULL,           -- canonical JSON of the signed summary
      summary_hash TEXT NOT NULL,
      signature TEXT NOT NULL,
      issued_at TEXT NOT NULL
    );
  `);
  return db;
}

export const nowIso = () => new Date().toISOString();
export const today = () => new Date().toISOString().slice(0, 10);
