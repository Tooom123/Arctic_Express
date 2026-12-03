import { createHash } from "node:crypto";
import { database } from "../lib/cache";
import { config } from "../lib/config";
import * as api from "../lib/keenable/client";
import { boundary } from "./store";

export async function bornAfter(
  term: string,
  simDate: string,
): Promise<{ bornAfter: boolean; firstCapture?: string }> {
  const query = '"' + term.replace(/"/g, "").trim() + '"';
  const date = boundary(simDate);
  const id = createHash("sha256")
    .update(query + date)
    .digest("hex");
  const cached = database()
    .prepare("SELECT payload FROM first_seen WHERE id=?")
    .get(id) as { payload: string } | undefined;
  if (cached) return JSON.parse(cached.payload);
  const before = config.KEENABLE_TIME_MACHINE_ENABLED
    ? await api.timeMachineSearch(query, date, { maxResults: 5 })
    : await api.search({
        query,
        acquiredBefore: date,
        publishedBefore: date,
        maxResults: 5,
      });
  const contains = (s: string) => s.toLowerCase().includes(term.toLowerCase());
  if (
    before.results.some(
      (p) =>
        p.capturedAt &&
        Date.parse(p.capturedAt) <= Date.parse(date) &&
        contains(p.title + " " + p.snippet),
    )
  ) {
    const result = { bornAfter: false };
    database()
      .prepare("INSERT OR REPLACE INTO first_seen VALUES (?,?)")
      .run(id, JSON.stringify(result));
    return result;
  }
  const after = await api.search({ query, acquiredAfter: date, maxResults: 5 });
  const dates = after.results
    .filter(
      (p) =>
        contains(p.title + " " + p.snippet) &&
        p.capturedAt &&
        Date.parse(p.capturedAt) > Date.parse(date),
    )
    .map((p) => p.capturedAt!)
    .sort();
  // Absence from the archive is only evidence about index coverage.
  const result = {
    bornAfter: dates.length > 0,
    ...(dates[0] ? { firstCapture: dates[0] } : {}),
  };
  database()
    .prepare("INSERT OR REPLACE INTO first_seen VALUES (?,?)")
    .run(id, JSON.stringify(result));
  return result;
}
