import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("../lib/config", () => ({
  config: {
    DATABASE_PATH: ":memory:",
    DEMO_MODE: "live",
    KEENABLE_TIME_MACHINE_ENABLED: true,
    LLM_MODEL_FAST: "deepseek-4-1-flash-1017",
  },
}));
vi.mock("../lib/keenable/client", () => ({
  ProviderError: class extends Error {
    constructor(public status: number) {
      super();
    }
  },
  timeMachineSearch: vi.fn(),
  timeMachineFetch: vi.fn(),
  timeMachineVersions: vi.fn(),
  search: vi.fn(),
}));
vi.mock("../lib/llm/client", () => ({ chat: vi.fn() }));
import * as api from "../lib/keenable/client";
import { chat } from "../lib/llm/client";
import * as tools from "./tools";
import { database } from "../lib/cache";
import { checkDecision } from "./proofs";
import { recommendationsSchema } from "../bench/recommend";
import { config } from "../lib/config";
import { statistics } from "../bench/diagnose";
import { clearRun, history } from "../bench/events";
const page = {
  url: "https://example.com/news",
  title: "News",
  snippet: "Revenue grew 20 percent.",
  capturedAt: "2025-02-01T00:00:00Z",
  publishedAt: null,
};
const response = (results: unknown[]) => ({
  results,
  usage: { usd: 0.004, credits: 1 },
});
const ctx = (): tools.RunContext => ({
  runId: "test",
  simDate: "2025-03-01",
  universe: ["NVDA"],
  remainingToolCalls: 10,
});
beforeEach(() => {
  clearRun("test");
  config.KEENABLE_TIME_MACHINE_ENABLED = true;
  vi.resetAllMocks();
  for (const name of [
    "evidence",
    "tool_calls",
    "decisions",
    "proof_checks",
    "first_seen",
  ])
    database().exec("DELETE FROM " + name);
  vi.mocked(chat).mockResolvedValue({
    message: { role: "assistant", content: '{"terms":[]}' },
    usd: 0,
  });
});
describe("historical isolation", () => {
  it("uses saved snippets in fallback mode without fetching the current web", async () => {
    config.KEENABLE_TIME_MACHINE_ENABLED = false;
    vi.mocked(api.search).mockResolvedValue(response([page]) as never);
    const c = ctx();
    await tools.search(c, "earnings");
    expect((await tools.fetch(c, page.url)).content).toBe(page.snippet);
    expect(api.timeMachineFetch).not.toHaveBeenCalled();
    c.closed = true;
    await expect(tools.now(c)).rejects.toThrow("step_closed");
  });
  it("rejects claims contradicted by the historical page", async () => {
    vi.mocked(api.timeMachineFetch).mockResolvedValue(
      response([{ url: page.url, status: "ok", page }]) as never,
    );
    vi.mocked(chat).mockResolvedValue({
      message: { role: "assistant", content: '{"supported":false}' },
      usd: 0,
    });
    const checks = await checkDecision({
      id: "bad",
      runId: "test",
      simDate: "2025-03-01",
      itemId: "NVDA",
      side: "long",
      confidence: 0.7,
      rationale: "",
      at: "",
      proofs: [{ url: page.url, quote: "Revenue collapsed" }],
    });
    expect(checks[0].status).toBe("not_supported");
  });
  it("computes source hit rates and confidence calibration from measured outcomes", () => {
    const decision = {
      id: "one",
      runId: "test",
      simDate: "2025-03-01",
      itemId: "NVDA",
      side: "long" as const,
      confidence: 0.9,
      rationale: "",
      at: "",
      proofs: [],
    };
    const stats = statistics(
      [decision],
      [{ decisionId: "one", url: page.url, status: "ok" }],
      new Map([["one", false]]),
    );
    expect(stats.bySource[0]).toEqual({
      domain: "example.com",
      decisions: 1,
      hitRate: 0,
    });
    expect(stats.calibration[3]).toMatchObject({
      n: 1,
      predicted: 0.9,
      actual: 0,
    });
  });
  it("drops future and undated results, strips content and records actual cost", async () => {
    vi.mocked(api.timeMachineSearch).mockResolvedValue(
      response([
        page,
        {
          ...page,
          url: "https://example.com/future",
          capturedAt: "2025-03-02",
        },
        { ...page, capturedAt: null },
      ]) as never,
    );
    const c = ctx();
    const pages = await tools.search(c, "earnings");
    expect(pages).toHaveLength(1);
    expect(pages[0].content).toBeUndefined();
    const log = JSON.parse(
      (
        database().prepare("SELECT payload FROM tool_calls").get() as {
          payload: string;
        }
      ).payload,
    );
    expect(log.blockedFuture).toBe(2);
    expect(log.cost.totalUsd).toBe(0.004);
    expect(c.remainingToolCalls).toBe(9);
  });
  it("charges budget synchronously across concurrent calls", async () => {
    const c = ctx();
    c.remainingToolCalls = 1;
    vi.mocked(api.timeMachineSearch).mockResolvedValue(response([]) as never);
    const result = await Promise.allSettled([
      tools.search(c, "a"),
      tools.search(c, "b"),
    ]);
    expect(result.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(api.timeMachineSearch).toHaveBeenCalledTimes(1);
  });
  it("refuses archived fetches from the future and logs rejection", async () => {
    vi.mocked(api.timeMachineFetch).mockResolvedValue(
      response([
        {
          url: page.url,
          status: "ok",
          page: { ...page, capturedAt: "2026-01-01" },
        },
      ]) as never,
    );
    await expect(tools.fetch(ctx(), page.url)).rejects.toThrow("unavailable");
    expect(
      database().prepare("SELECT count(*) AS n FROM evidence").get(),
    ).toEqual({ n: 0 });
  });
  it("stores decisions once and rejects invalid confidence or universe", async () => {
    const c = ctx();
    const input = {
      itemId: "NVDA",
      side: "long" as const,
      confidence: 0.8,
      proofs: [],
      rationale: "growth",
    };
    await tools.submitDecision(c, input);
    expect(history("test").map(e=>e.type)).toEqual(["decision","tool_call"]);
    await expect(tools.submitDecision(c, input)).rejects.toThrow(
      "already_submitted",
    );
    await expect(
      tools.submitDecision(c, { ...input, itemId: "OTHER" }),
    ).rejects.toThrow("outside_universe");
    await expect(
      tools.submitDecision(c, { ...input, confidence: 2 }),
    ).rejects.toThrow();
  });
  it("verifies normalized quotes, future captures and absent URLs", async () => {
    const d = {
      id: "d",
      runId: "test",
      simDate: "2025-03-01",
      itemId: "NVDA",
      side: "long" as const,
      confidence: 1,
      rationale: "growth",
      at: "",
      proofs: [{ url: page.url, quote: "Revenue grew 20 percent" }],
    };
    vi.mocked(api.timeMachineFetch).mockResolvedValue(
      response([{ url: page.url, status: "ok", page }]) as never,
    );
    expect((await checkDecision(d))[0].status).toBe("ok");
    vi.mocked(api.timeMachineFetch).mockResolvedValue(
      response([
        { url: "https://example.com/new", status: "not_captured" },
      ]) as never,
    );
    vi.mocked(api.timeMachineVersions).mockResolvedValue({
      versions: ["2026-01-01T00:00:00Z"],
    });
    expect(
      (
        await checkDecision({
          ...d,
          proofs: [{ url: "https://example.com/new", quote: "future" }],
        })
      )[0].status,
    ).toBe("captured_after_d");
    vi.mocked(api.timeMachineVersions).mockResolvedValue({ versions: [] });
    expect(
      (
        await checkDecision({
          ...d,
          proofs: [{ url: "https://example.com/missing", quote: "fake" }],
        })
      )[0].status,
    ).toBe("not_in_index");
  });
  it("rejects unknown recommendation settings and invalid limits", () => {
    const rec = (patch: unknown) => ({
      recommendations: [
        { title: "Fix", why: "Evidence", patch, estimatedFlips: 1 },
      ],
    });
    expect(
      recommendationsSchema.safeParse(
        rec({ systemPrompt: "Updated", requireProof: true }),
      ).success,
    ).toBe(true);
    expect(
      recommendationsSchema.safeParse(rec({ apiKey: "secret" })).success,
    ).toBe(false);
    expect(
      recommendationsSchema.safeParse(rec({ maxToolCallsPerStep: 100 }))
        .success,
    ).toBe(false);
  });
});
