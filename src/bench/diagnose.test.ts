import { beforeEach, expect, it, vi } from "vitest";
vi.mock("node:fs/promises", () => ({
  readFile: vi.fn(async (path: string) =>
    path.endsWith("benchmark.json")
      ? '{"kind":"markets","stepDays":7}'
      : "date,itemId,close\n2025-03-01,NVDA,100\n2025-03-08,NVDA,80",
  ),
}));
vi.mock("../lib/config", () => ({
  config: { LLM_MODEL_FAST: "deepseek-4-1-flash-1017" },
}));
vi.mock("../lib/llm/client", () => ({ chat: vi.fn() }));
vi.mock("../lib/keenable/client", () => ({ timeMachineSearch: vi.fn() }));
vi.mock("../sandbox/store", async () => {
  const actual = await vi.importActual<object>("../sandbox/store");
  return { ...actual, records: vi.fn() };
});
import { diagnose } from "./diagnose";
import { records } from "../sandbox/store";
import { chat } from "../lib/llm/client";
import { timeMachineSearch } from "../lib/keenable/client";
import type { Run } from "../contracts/types";
const run = {
  id: "run",
  request: { kind: "dev", benchmarkId: "mini" },
  steps: ["2025-03-01", "2025-03-08"],
} as Run;
const decision = {
  id: "d",
  runId: "run",
  simDate: "2025-03-01",
  itemId: "NVDA",
  side: "long",
  confidence: 1,
};
const url = "https://example.com/earnings";
beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(timeMachineSearch).mockResolvedValue({
    results: [
      {
        url,
        title: "warning",
        snippet: "falling revenue",
        capturedAt: "2025-02-28T00:00:00Z",
        publishedAt: null,
      },
    ],
    usage: { usd: 0, credits: 0 },
  });
  vi.mocked(chat)
    .mockResolvedValueOnce({
      message: {
        role: "assistant",
        content: '{"queries":["earnings warning","revenue decline"]}',
      },
      usd: 0,
    })
    .mockResolvedValue({
      message: { role: "assistant", content: '{"index":0}' },
      usd: 0,
    });
});
it.each([
  "memory_not_evidence",
  "never_searched",
  "seen_not_opened",
  "read_and_ignored",
])("diagnoses %s from measured loss and recorded evidence", async (kind) => {
  const calls =
    kind === "seen_not_opened"
      ? [
          {
            runId: "run",
            simDate: "2025-03-01",
            tool: "search",
            returnedUrls: [url],
          },
        ]
      : kind === "read_and_ignored"
        ? [
            {
              runId: "run",
              simDate: "2025-03-01",
              tool: "fetch",
              returnedUrls: [url],
            },
          ]
        : [];
  vi.mocked(records).mockImplementation(
    (table) =>
      (({
        decisions: [decision],
        proof_checks:
          kind === "memory_not_evidence"
            ? []
            : [{ decisionId: "d", url, status: "ok" }],
        tool_calls: calls,
        runs: [],
        reports: [],
      })[table] ?? []) as never,
  );
  expect((await diagnose(run))[0].kind).toBe(kind);
  if (kind === "memory_not_evidence")
    expect(timeMachineSearch).not.toHaveBeenCalled();
});
it("keeps holdout outcomes out of diagnosis", async () => {
  expect(
    await diagnose({ ...run, request: { ...run.request, kind: "holdout" } }),
  ).toEqual([]);
  expect(records).not.toHaveBeenCalled();
  expect(chat).not.toHaveBeenCalled();
});
