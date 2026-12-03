import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("./catalog", () => ({
  getBenchmarkSync: () => ({ id: "mini", kind: "markets", stepDays: 7, universe: [{ id: "NVDA", label: "Nvidia" }, { id: "AMD", label: "AMD" }] }),
  getPrices: () =>
    new Map([
      ["2025-03-01", new Map([["NVDA", 100], ["AMD", 100]])],
      ["2025-03-08", new Map([["NVDA", 80], ["AMD", 95]])],
    ]),
}));
vi.mock("../lib/config", () => ({ config: { LLM_MODEL_FAST: "deepseek-4-1-flash-1017" } }));
vi.mock("../lib/llm/client", () => ({ chat: vi.fn() }));
vi.mock("../lib/cache/cost", () => ({ recordCost: vi.fn() }));
vi.mock("../lib/keenable/client", () => ({ timeMachineSearch: vi.fn() }));
vi.mock("../sandbox/store", async () => {
  const actual = await vi.importActual<object>("../sandbox/store");
  return { ...actual, runRecords: vi.fn(), checksOf: vi.fn() };
});
import { diagnose, diagnoseRun, exposure } from "./diagnose";
import { checksOf, runRecords } from "../sandbox/store";
import { chat } from "../lib/llm/client";
import { timeMachineSearch } from "../lib/keenable/client";
import type { Decision, ProofCheck, Run, ToolCall } from "../contracts/types";

const run = { id: "run", request: { kind: "dev", benchmarkId: "mini" }, steps: ["2025-03-01"] } as Run;
const dec = (over: Partial<Decision>): Decision => ({
  id: "d",
  runId: "run",
  simDate: "2025-03-01",
  itemId: "NVDA",
  side: "long",
  confidence: 1,
  proofs: [{ url: "https://agent.com/a", quote: "q" }],
  rationale: "Blackwell demand",
  at: "",
  ...over,
});
const ok = (decisionId: string): ProofCheck => ({ decisionId, url: "https://agent.com/a", status: "ok" });
const url = "https://www.example.com/earnings/";
const reply = (content: string) => ({ message: { role: "assistant", content }, usd: 0 });

function setup(decisions: Decision[], checks: ProofCheck[], calls: Partial<ToolCall>[] = []) {
  vi.mocked(runRecords).mockImplementation(((table: string) => (table === "decisions" ? decisions : calls)) as typeof runRecords);
  vi.mocked(checksOf).mockReturnValue(checks as never);
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(timeMachineSearch).mockResolvedValue({
    results: [
      { url, title: "Nvidia warns on supply", snippet: "falling revenue", capturedAt: "2025-02-28T00:00:00Z", publishedAt: null },
      { url: "https://future.com/x", title: "later", snippet: "", capturedAt: "2025-03-05T00:00:00Z", publishedAt: null },
    ],
    usage: { usd: 0, credits: 0 },
  } as never);
  vi.mocked(chat).mockImplementation((async (p: { messages: { content: string }[] }) =>
    p.messages[0]!.content.includes("research coach")
      ? reply('{"queries":["Nvidia supply warning March 2025","Nvidia revenue outlook March 2025"]}')
      : reply('{"index":0,"why":"warned on supply"}')) as never);
});

describe("diagnose", () => {
  it.each([
    ["never_searched", []],
    ["seen_not_opened", [{ simDate: "2025-03-01", tool: "search", returnedUrls: ["https://example.com/earnings"] }]],
    ["read_and_ignored", [{ simDate: "2025-02-22", tool: "fetch", returnedUrls: ["http://example.com/earnings"] }]],
  ])("%s from the hindsight page and the run's own log", async (kind, calls) => {
    setup([dec({})], [ok("d")], calls as Partial<ToolCall>[]);
    const [entry] = await diagnose(run);
    expect(entry).toMatchObject({ decisionId: "d", kind, evidenceUrl: url, evidenceNote: "warned on supply" });
  });

  it("memory_not_evidence without any LLM call when no proof holds", async () => {
    setup([dec({})], [{ decisionId: "d", url: "https://agent.com/a", status: "not_in_index" }]);
    expect((await diagnose(run))[0]!.kind).toBe("memory_not_evidence");
    expect(chat).not.toHaveBeenCalled();
  });

  it("the hindsight LLM is told the real outcome; pages captured after D never reach the judge", async () => {
    setup([dec({})], [ok("d")]);
    await diagnose(run);
    const first = JSON.parse(vi.mocked(chat).mock.calls[0]![0].messages[1]!.content as string);
    expect(first).toMatchObject({ rightCall: "short", whatHappened: expect.stringContaining("-20.0%") });
    const judged = JSON.parse(vi.mocked(chat).mock.calls[1]![0].messages[1]!.content as string);
    expect(judged.pages.map((p: { title: string }) => p.title)).toEqual(["Nvidia warns on supply"]);
  });

  it("only wrong calls, most costly first; winners and flats are ignored", async () => {
    setup(
      [dec({ id: "small", itemId: "AMD" }), dec({ id: "big" }), dec({ id: "win", itemId: "AMD", side: "short", simDate: "2025-03-01" })],
      [],
    );
    // effective decision per (date,item) is the last one: AMD → "win" (short, right) — so only "big" loses
    const r = await diagnoseRun(run);
    expect(r.examined).toBe(1);
    expect(r.entries.map((e) => e.decisionId)).toEqual(["big"]);
  });

  it("no supporting page → unexplained, counted but not diagnosed", async () => {
    setup([dec({})], [ok("d")]);
    vi.mocked(chat).mockImplementation((async (p: { messages: { content: string }[] }) =>
      p.messages[0]!.content.includes("research coach") ? reply('{"queries":["a b c"]}') : reply('{"index":null}')) as never);
    const r = await diagnoseRun(run);
    expect(r).toMatchObject({ entries: [], unexplained: 1, examined: 1 });
  });

  it("a broken LLM reply is retried once, then the loss is reported failed", async () => {
    setup([dec({})], [ok("d")]);
    vi.mocked(chat).mockResolvedValue(reply("not json") as never);
    await expect(diagnoseRun(run)).rejects.toThrow(/diagnosis failed/);
    expect(chat).toHaveBeenCalledTimes(2);
  });

  it("holdout runs are never diagnosed", async () => {
    expect(await diagnose({ ...run, request: { ...run.request, kind: "holdout" } } as Run)).toEqual([]);
  });
});

it("exposure ignores pages seen after D", () => {
  const calls = [{ simDate: "2025-03-08", tool: "fetch", returnedUrls: [url] }] as ToolCall[];
  expect(exposure(calls, "2025-03-01", url)).toBe("never_searched");
});

import { isBadTiming } from "./diagnose";
it("bad_timing: lost over the step, right over two steps by more than the loss", () => {
  expect(isBadTiming("long", -0.03, 0.05)).toBe(true);
  expect(isBadTiming("long", -0.03, 0.02)).toBe(false); // recovered less than it lost
  expect(isBadTiming("short", 0.04, -0.06)).toBe(true);
  expect(isBadTiming("long", -0.03, null)).toBe(false);
  expect(isBadTiming("long", 0.03, 0.05)).toBe(false); // not a loss
});

import { outcomeText } from "./diagnose";
import type { Benchmark } from "../contracts/types";
it("trends: the hindsight prompts talk about public attention, never about a stock", () => {
  const b = { kind: "trends", stepDays: 14, universe: [{ id: "term:labubu", label: "Labubu" }] } as unknown as Benchmark;
  const o = outcomeText(b, { decision: dec({ itemId: "term:labubu" }), measuredReturn: -0.4 });
  expect(o).toMatchObject({ subject: 'public attention to "Labubu"', direction: "fade", right: "short" });
  expect(o.hint).toMatch(/not a stock/);
  const m = outcomeText({ ...b, kind: "markets" } as Benchmark, { decision: dec({ itemId: "term:labubu" }), measuredReturn: 0.1 });
  expect(m).toMatchObject({ subject: "Labubu", direction: "go up", hint: "" });
});
