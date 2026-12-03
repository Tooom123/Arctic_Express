import { afterEach, describe, expect, it } from "vitest";
import { database } from "../cache";
import { spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { cooldown, reserveSlot } from "./limiter";

describe("shared Keenable limiter", () => {
  // never leave a far-future slot in the shared test DB: later requests in this run would wait for it
  afterEach(() => {
    database().prepare("DELETE FROM keenable_limiter").run();
  });
  it("spaces slots by 1000/rps and a 429 cooldown delays everyone", () => {
    // the schedule is shared with every other test file in the run (same test DB, real requests reserve slots
    // at Date.now()): start far beyond anything already scheduled, so the expectations are order-independent
    const t = Date.now() + 10 * 365 * 86_400_000;
    const waits = [0, 1, 2, 3].map(() => reserveSlot(8, t));
    expect(waits).toEqual([0, 125, 250, 375]);
    cooldown(2000, t);
    expect(reserveSlot(8, t)).toBe(2000);
  });

  it("4 concurrent OS processes on the same database never share a slot", async () => {
    const db = join(mkdtempSync(join(tmpdir(), "limiter-")), "l.sqlite");
    const script = `
      const D = require("better-sqlite3"); const db = new D(process.argv[1]); db.pragma("busy_timeout = 5000");
      db.exec("CREATE TABLE IF NOT EXISTS keenable_limiter (id INTEGER PRIMARY KEY CHECK (id = 1), next_ms INTEGER NOT NULL)");
      const st = db.prepare("INSERT INTO keenable_limiter (id, next_ms) VALUES (1, @now + @iv) ON CONFLICT(id) DO UPDATE SET next_ms = max(next_ms, @now) + @iv RETURNING next_ms");
      const out = []; for (let i = 0; i < 200; i++) out.push(st.get({ now: 0, iv: 125 }).next_ms);
      console.log(JSON.stringify(out));`;
    const run = () =>
      new Promise<number[]>((resolve, reject) => {
        const p = spawn(process.execPath, ["-e", script, db]);
        let out = "";
        p.stdout.on("data", (c) => (out += c));
        p.on("error", reject);
        p.on("close", () => resolve(JSON.parse(out)));
      });
    // the same statement as reserveSlot, from 4 processes at once: 800 distinct slots, exactly 125 ms apart
    const all = (await Promise.all([run(), run(), run(), run()])).flat().sort((x, y) => x - y);
    expect(new Set(all).size).toBe(800);
    expect(all.every((v, i) => i === 0 || v - all[i - 1] === 125)).toBe(true);
  });
});
