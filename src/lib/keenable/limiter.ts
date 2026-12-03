/**
 * One Keenable rate limit for every process on this machine (dev server, bench CLI, autopilot, workers, scripts).
 *
 * Measured limit (docs/QUESTIONS.md): 16 req/s → 36 × 429, 8 req/s → 0. A per-process limiter lets N processes
 * send N × 8 req/s. Here every request reserves its send slot in ONE SQLite row, atomically:
 *
 *   next = max(next, now) + interval   RETURNING next   →   my slot = next − interval
 *
 * A single UPSERT … RETURNING statement is atomic in SQLite (the write lock serializes writers), so slots are
 * strictly spaced by `interval` across processes. A 429 anywhere pushes `next` forward for everyone (cooldown).
 * If the database is unavailable the limiter degrades to an in-process schedule (never blocks a run).
 */
import { database } from "../cache";

let localNext = 0;
let ready = false;

function db() {
  const d = database();
  if (!ready) {
    d.exec("CREATE TABLE IF NOT EXISTS keenable_limiter (id INTEGER PRIMARY KEY CHECK (id = 1), next_ms INTEGER NOT NULL)");
    ready = true;
  }
  return d;
}

/** Reserves the next send slot; returns how many ms to wait before sending. */
export function reserveSlot(maxRps: number, now = Date.now()): number {
  const interval = Math.ceil(1000 / Math.max(1, maxRps));
  try {
    const row = db()
      .prepare(
        "INSERT INTO keenable_limiter (id, next_ms) VALUES (1, @now + @iv) ON CONFLICT(id) DO UPDATE SET next_ms = max(next_ms, @now) + @iv RETURNING next_ms",
      )
      .get({ now, iv: interval }) as { next_ms: number };
    return Math.max(0, row.next_ms - interval - now);
  } catch {
    const slot = Math.max(now, localNext);
    localNext = slot + interval;
    return slot - now;
  }
}

/** After a 429: nobody sends before now + ms. */
export function cooldown(ms: number, now = Date.now()) {
  localNext = Math.max(localNext, now + ms);
  try {
    db()
      .prepare(
        "INSERT INTO keenable_limiter (id, next_ms) VALUES (1, @until) ON CONFLICT(id) DO UPDATE SET next_ms = max(next_ms, @until)",
      )
      .run({ until: now + ms });
  } catch {
    /* in-process cooldown already applied */
  }
}
