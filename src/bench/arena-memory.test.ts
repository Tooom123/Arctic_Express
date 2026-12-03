import { describe, expect, it } from "vitest";
import { arenaMarkdown, leakCell, rankArena } from "./arena";

describe("arena 'remembers the future' column (TIME memory probe)", () => {
  it("each probed model gets its recorded leak rate; unprobed models show n/a", () => {
    const rows = rankArena([
      { model: "deepseek-4-1-flash-1017", runId: "r1", status: "done" },
      { model: "not-a-probed-model", runId: "r2", status: "done" },
    ]);
    const ds = rows.find((r) => r.model === "deepseek-4-1-flash-1017")!;
    // from data/demo/memory-probe.json (npm run memory:probe): 13/19
    expect(ds.memoryLeak).toMatchObject({ n: 19 });
    expect(ds.memoryLeak!.leakRate).toBeCloseTo(13 / 19, 3);
    expect(rows.find((r) => r.model === "not-a-probed-model")!.memoryLeak).toBeUndefined();
    const md = arenaMarkdown(rows, "t");
    expect(md).toContain("Remembers the future");
    expect(md).toContain("68% [46–85] n=19");
  });
  it("leakCell formats rate and Wilson CI", () => {
    expect(leakCell({ leakRate: 0, n: 19, ci95: [0, 0.168] })).toBe("0% [0–17] n=19");
    expect(leakCell(undefined)).toBe("n/a");
  });
});
