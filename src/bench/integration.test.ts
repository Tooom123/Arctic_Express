/**
 * Integration (HARNESS × TIME): the LLM demo agent through track TIME's real sandbox (tools, evidence store,
 * proof checker with LLM judge and first-seen), with Keenable and Verda mocked at the HTTP / transport level.
 * Checks the run completes, proofs are verified, and every event is emitted exactly once.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { config } from "@/lib/config";
import { setTransport, type RawCompletion, type Transport } from "@/lib/llm/client";
import { timeSandbox } from "@/agents/demo/sandbox";
import type { AgentConfig } from "@/contracts/types";
import { createRun, executeRun, getRunState, history } from "./orchestrator";

const QUOTE = "Analysts expect strong demand this week.";
const saved = { ...config };
let restore = () => {};

function keenableFetch(url: string, init: RequestInit): Promise<Response> {
  const body = JSON.parse(String(init.body ?? "{}"));
  const asOf: string = body.as_of ?? "2025-09-01T00:00:00Z";
  const before = new Date(Date.parse(asOf) - 2 * 86400000).toISOString();
  const after = new Date(Date.parse(asOf) + 3 * 86400000).toISOString();
  const usage = { total: { amount: 0.004 } };
  if (url.includes("time-machine/search")) {
    if (String(body.query).startsWith('"')) {
      const term = String(body.query).replace(/"/g, "");
      return Promise.resolve(Response.json({ results: [{ url: "https://old.example.com/t", title: `${term} history`, snippet: term, acquired_at: "2024-01-01T00:00:00Z" }], usage }));
    }
    const slug = String(body.query).toLowerCase().replace(/[^a-z0-9]+/g, "-");
    return Promise.resolve(
      Response.json({
        results: [
          { url: `https://news.example.com/${slug}/a`, title: `${body.query} A`, snippet: "demand", acquired_at: before, published_at: before },
          // defense in depth: a result captured after as_of must be dropped and counted
          { url: `https://news.example.com/${slug}/future`, title: "from the future", snippet: "x", acquired_at: after },
        ],
        usage,
      }),
    );
  }
  if (url.includes("time-machine/fetch")) {
    const u = body.urls[0];
    return Promise.resolve(Response.json({ results: [{ url: u, status: "ok", title: "Page", snippet: "demand", acquired_at: before, content: `Some context. ${QUOTE} More text.` }], usage }));
  }
  if (url.includes("time-machine/versions")) return Promise.resolve(Response.json({ versions: [] }));
  return Promise.reject(new Error(`unexpected URL in test: ${url}`));
}

type Msg = { role: string; content: string };
const call = (name: string, args: unknown): RawCompletion => ({
  choices: [{ message: { role: "assistant", content: "", tool_calls: [{ id: `c_${Math.random()}`, type: "function", function: { name, arguments: JSON.stringify(args) } }] } }],
  usage: { prompt_tokens: 800, completion_tokens: 80 },
});
const text = (content: string): RawCompletion => ({ choices: [{ message: { role: "assistant", content } }], usage: { prompt_tokens: 100, completion_tokens: 10 } });

const llm: Transport = async (body) => {
  const msgs = body.messages as Msg[];
  if (body.response_format) {
    const sys = msgs[0]!.content;
    if (/supported/i.test(sys)) return text('{"supported": true}');
    if (/Extract/i.test(sys)) return text('{"terms": ["Rubin CPX"]}');
    return text('{"recommendations": []}');
  }
  const item = /Asset: ([A-Z-]+)/.exec(msgs[0]!.content)![1]!;
  const tools = msgs.filter((m) => m.role === "tool");
  if (tools.length === 0) return call("search", { query: `${item} news September 2025` });
  if (tools.length === 1) return call("fetch", { url: JSON.parse(tools[0]!.content).results[0].url });
  const url = JSON.parse(tools[1]!.content).url;
  return call("submit_decision", { itemId: item, side: "long", confidence: 0.65, proofs: [{ url, quote: QUOTE }], rationale: "Rubin CPX demand" });
};

const cfg: AgentConfig = {
  agentId: "agent-integration",
  version: 1,
  model: "deepseek-4-1-flash-1017",
  systemPrompt: "Integration test agent.",
  preferDomains: [],
  avoidDomains: [],
  maxToolCallsPerStep: 4,
  requireProof: true,
  minConfidence: 0,
};

beforeAll(() => {
  Object.assign(config, { KEENABLE_API_KEY: "test", KEENABLE_TIME_MACHINE_ENABLED: true, KEENABLE_MAX_RPS: 1000, DEMO_MODE: "live" });
  vi.stubGlobal("fetch", (u: string | URL, init: RequestInit) => keenableFetch(String(u), init));
  restore = setTransport(llm);
});
afterAll(() => {
  Object.assign(config, saved);
  vi.unstubAllGlobals();
  restore();
});

describe("demo agent × TIME sandbox", () => {
  it("runs mini end to end through TIME's tools and proof checker, events emitted once", async () => {
    const run = await createRun("acc_i", { benchmarkId: "mini", kind: "dev", agent: { mode: "hosted", agentId: cfg.agentId, configVersion: 1 }, idempotencyKey: "integ-1" }, { config: cfg });
    const report = await executeRun(run.id, { sandbox: timeSandbox, stepParallelism: 4 });
    const s = getRunState(run.id)!;
    const ev = history(run.id);
    const count = (t: string) => ev.filter((e) => e.type === t).length;

    expect(s.run.status).toBe("done");
    expect(report!.counters.decisions).toBe(20);
    expect(report!.counters.provenDecisions).toBe(20);
    expect(report!.counters.lookedIntoFuture).toBe(20); // one future result dropped per search
    expect(report!.cost.keenableUsd).toBeGreaterThan(0);
    // exactly once: sandbox-emitted events are not re-emitted by the orchestrator
    expect(count("decision")).toBe(20);
    expect(count("tool_call")).toBe(s.toolCalls.length);
    expect(count("proof_check")).toBe(s.checks.length);
    expect(s.checks.every((c) => c.status === "ok")).toBe(true);
    expect(new Set(s.decisions.map((d) => d.id)).size).toBe(20);
  });
});
