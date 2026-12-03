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
