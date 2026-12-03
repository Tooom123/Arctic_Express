import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadTrendSources } from "./trend-sources-data";

const trend = (id: string) => ({ id, label: id, domain: "games", outcome: "exploded", mainstreamDate: "2024-01-20", referenceDate: "2024-01-20" });
const place = (trendId: string) => ({ trendId, url: `https://example.com/${trendId}`, domain: "example.com", type: "web", capturedAt: "2023-12-01T00:00:00Z", leadDays: 50 });
function write(dir: string, ids: string[]) {
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "trends.json"), JSON.stringify({ trends: ids.map(trend) }));
  writeFileSync(join(dir, "places.json"), JSON.stringify(ids.map(place)));
}

describe("trend-sources loader", () => {
  it("merges the core set with every shard", () => {
    const root = mkdtempSync(join(tmpdir(), "ts-"));
    write(root, ["a", "b"]);
    write(join(root, "shards", "sources-2023"), ["c"]);
    const r = loadTrendSources(root);
    expect(r.trends.map((t) => t.id).sort()).toEqual(["a", "b", "c"]);
    expect(r.places).toHaveLength(3);
  });
  it("rejects a duplicate trend id across files", () => {
    const root = mkdtempSync(join(tmpdir(), "ts-"));
    write(root, ["a"]);
    write(join(root, "shards", "sources-dup"), ["a"]);
    expect(() => loadTrendSources(root)).toThrow(/duplicate trend id "a"/);
  });
});
