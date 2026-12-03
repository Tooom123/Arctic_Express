import { database } from "../lib/cache";
import type { SandboxPage } from "../contracts/types";

export function evidence(
  run: string,
  day: string,
  url: string,
): SandboxPage | undefined {
  const row = database()
    .prepare(
      "SELECT payload FROM evidence WHERE run=? AND day<=? AND url=? ORDER BY day DESC LIMIT 1",
    )
    .get(run, day, url) as { payload: string } | undefined;
  return row ? JSON.parse(row.payload) : undefined;
}
export function saveEvidence(run: string, day: string, page: SandboxPage) {
  const previous = evidence(run, day, page.url);
  database()
    .prepare("INSERT OR REPLACE INTO evidence VALUES (?,?,?,?)")
    .run(
      run,
      day,
      page.url,
      JSON.stringify({
        ...previous,
        ...page,
        content: page.content ?? previous?.content,
      }),
    );
}
export function records<T>(
  table: "decisions" | "tool_calls" | "proof_checks" | "runs" | "reports",
): T[] {
  return (
    database().prepare(`SELECT payload FROM ${table}`).all() as {
      payload: string;
    }[]
  ).map((r) => JSON.parse(r.payload));
}
/** Rows of one run only (indexed lookup on payload.runId instead of a full-table scan). */
export function runRecords<T>(table: "decisions" | "tool_calls", runId: string): T[] {
  return (
    database().prepare(`SELECT payload FROM ${table} WHERE json_extract(payload,'$.runId')=?`).all(runId) as {
      payload: string;
    }[]
  ).map((r) => JSON.parse(r.payload));
}
/** Proof checks of the given decisions (proof_checks ids are "<decisionId>:<url>"). */
export function checksOf<T>(decisionIds: string[]): T[] {
  const stmt = database().prepare("SELECT payload FROM proof_checks WHERE id >= ? AND id < ?");
  // ":" + 1 = ";" — range scan on the primary key
  return decisionIds.flatMap((id) => (stmt.all(id + ":", id + ";") as { payload: string }[]).map((r) => JSON.parse(r.payload)));
}
/** URL identity for "did the agent see this page": scheme, www, trailing slash, fragment ignored. */
export function sameUrl(a: string, b: string) {
  const key = (u: string) => {
    try {
      const x = new URL(u);
      return x.hostname.replace(/^www\./, "") + x.pathname.replace(/\/+$/, "") + x.search;
    } catch {
      return u;
    }
  };
  return key(a) === key(b);
}
export function boundary(day: string) {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(day) ||
    new Date(day).toISOString().slice(0, 10) !== day
  )
    throw new Error("invalid_simulated_date");
  return day + "T00:00:00.000Z";
}
export function available(page: SandboxPage, day: string) {
  return (
    page.capturedAt !== null &&
    Number.isFinite(Date.parse(page.capturedAt)) &&
    Date.parse(page.capturedAt) <= Date.parse(boundary(day))
  );
}
