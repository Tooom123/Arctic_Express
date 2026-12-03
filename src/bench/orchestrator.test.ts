import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
// persistence is isolated by vitest.config.ts (HARNESS_RUNS_DIR, DATABASE_PATH in a temp dir)
import type { AgentConfig } from "@/contracts/types";
import { setTransport, LlmError, type RawCompletion, type Transport } from "@/lib/llm/client";
import { fakeSandbox, type Sandbox } from "@/agents/demo/sandbox";
import { inlineToolCalls, parseArgs, runItem } from "@/agents/demo/agent";
import { createRun, executeRun, history, nextStep, callTool, endStep, RunError, __resetForTests, getRunState, resumeRuns } from "./orchestrator";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const cfg: AgentConfig = {
  agentId: "test-agent",
  version: 1,
  model: "deepseek-4-1-flash-1017",
  systemPrompt: "Test agent.",
  preferDomains: [],
  avoidDomains: [],
  maxToolCallsPerStep: 4,
  requireProof: false,
  minConfidence: 0,
};

type Msg = { role: string; content: string; tool_calls?: unknown[] };
const call = (name: string, args: unknown, raw = false): RawCompletion => ({
  choices: [{ message: { role: "assistant", content: "", tool_calls: [{ id: `c_${Math.random()}`, type: "function", function: { name, arguments: raw ? String(args) : JSON.stringify(args) } }] } }],
  usage: { prompt_tokens: 1000, completion_tokens: 100 },
});
const itemOf = (msgs: Msg[]) => /Asset: ([A-Z-]+)/.exec(msgs[0]!.content)?.[1] ?? "?";

/** search → fetch first result → submit long with an exact quote from the fake page. */
const scripted =
  (opts: { failItem?: string; malformed?: boolean } = {}): Transport =>
  async (body) => {
    const msgs = body.messages as Msg[];
    const item = itemOf(msgs);
    if (opts.failItem === item) throw new LlmError("timeout after 10 ms", 408, true);
    const tools = msgs.filter((m) => m.role === "tool");
    const last = tools[tools.length - 1]?.content ?? "";
    if (opts.malformed && tools.length === 0) return call("search", "{query: 'x news',}", true); // repairable
    if (opts.malformed && tools.length === 1) return call("fetch", "%%% not json", true); // hopeless
    if (tools.length === 0 || (opts.malformed && tools.length === 2)) return call("search", { query: `${item} news September 2025` });
    if (!last.includes('"content"') && last.includes("results")) {
      const url = JSON.parse(last).results[0].url;
      return call("fetch", { url });
    }
    const url = /"url":"([^"]+)"/.exec(last)?.[1] ?? "https://fake.hindsight.test/x";
    return call("submit_decision", { itemId: item, side: "long", confidence: 0.7, proofs: [{ url, quote: "Analysts expect strong demand this week." }], rationale: "fake page says demand is strong" });
  };

let restore: () => void = () => {};
afterEach(() => restore());
beforeAll(() => __resetForTests());

const req = (kind: "dev" | "holdout", key: string, agentId = cfg.agentId) => ({
  benchmarkId: "mini",
  kind,
  agent: { mode: "hosted" as const, agentId, configVersion: 1 },
  idempotencyKey: key,
});

describe("orchestrator (hosted)", () => {
  it("includes provider spend incurred before a proof evaluation fails exactly once", async () => {
    restore = setTransport(scripted());
    let failed = false;
    const sb: Sandbox = {...fakeSandbox, async checkProofs(d, seen) {
      if (!failed) {
        failed = true;
        throw Object.assign(new Error("judge failed after retrieval"), {evaluationCost:{keenableUsd:0.004,llmUsd:0,totalUsd:0.004}});
      }
      return fakeSandbox.checkProofs(d, seen);
    }};
    const agentId="agent-proof-cost";
    const run=await createRun("acc_t",req("dev","proof-cost",agentId),{config:{...cfg,agentId}});
    const report=await executeRun(run.id,{sandbox:sb,stepParallelism:1});
    expect(report!.cost.keenableUsd).toBe(0.004);
    expect(getRunState(run.id)!.stats.keenableUsd).toBe(0.004);
    expect(history(run.id).filter(e=>e.type==="step_error"&&JSON.stringify(e.data).includes("judge failed after retrieval"))).toHaveLength(1);
  });
  it("runs mini end to end: 4 steps × 5 items, two curves, every event type", async () => {
    restore = setTransport(scripted());
    const run = await createRun("acc_t", req("dev", "k1"), { config: cfg });
    expect(run.status).toBe("reserved");
    expect(run.steps).toEqual(["2025-09-02", "2025-09-09", "2025-09-16", "2025-09-23"]);
    const report = await executeRun(run.id, { sandbox: fakeSandbox, stepParallelism: 2 });
    expect(report).toBeDefined();
    expect(report!.equity).toHaveLength(5);
    expect(report!.counters.decisions).toBe(20);
    expect(report!.counters.provenDecisions).toBe(20);
    expect(report!.cost.llmUsd).toBeGreaterThan(0);
    expect(report!.certificate.summaryHash).toMatch(/^[0-9a-f]{64}$/);
    const types = new Set(history(run.id).map((e) => e.type));
    for (const t of ["status", "tool_call", "decision", "proof_check", "equity", "report"]) expect(types.has(t as never)).toBe(true);
    const eq = history(run.id).filter((e) => e.type === "equity").map((e) => (e.data as { simDate: string }).simDate);
    expect(eq).toEqual([...eq].sort()); // in date order even with parallel steps
    expect(getRunState(run.id)!.run.status).toBe("done");
  });

  it("same idempotency key = same run", async () => {
    const a = await createRun("acc_t", req("dev", "k-idem"), { config: cfg });
    const b = await createRun("acc_t", req("dev", "k-idem"), { config: cfg });
    expect(a.id).toBe(b.id);
  });

  it("survives a Verda timeout: the item is closed flat and reported as a step_error", async () => {
    restore = setTransport(scripted({ failItem: "ORCL" }));
    const run = await createRun("acc_t", req("dev", "k-timeout", "agent-timeout"), { config: { ...cfg, agentId: "agent-timeout" } });
    const report = await executeRun(run.id, { sandbox: fakeSandbox, stepParallelism: 4 });
    expect(report!.counters.decisions).toBe(16);
    const errs = history(run.id).filter((e) => e.type === "step_error" && (e.data as { itemId?: string }).itemId);
    expect(errs).toHaveLength(4);
    expect(JSON.stringify(errs[0]!.data)).toMatch(/ORCL/);
    expect(JSON.stringify(errs[0]!.data)).toMatch(/timeout/);
  });

  it("run integrity: a run where the LLM quota rejects every call ends failed, and does not burn the one holdout run", async () => {
    // reproduces markets v2 on 2026-12-03: Verda answered 429 "tenant rpm" to all 130 calls, the run ended "done" with 0 decisions
    const c = { ...cfg, agentId: "agent-quota" };
    restore = setTransport(scripted());
    const dev = await createRun("acc_t", req("dev", "q-dev", "agent-quota"), { config: c });
    await executeRun(dev.id, { sandbox: fakeSandbox, stepParallelism: 4 });
    restore();
    restore = setTransport(async () => {
      throw new LlmError('Verda HTTP 429: {"error":{"message":"rate limit exceeded: tenant rpm"}}', 429, true, 1);
    });
    const h1 = await createRun("acc_t", req("holdout", "q-h1", "agent-quota"), { config: c });
    await expect(executeRun(h1.id, { sandbox: fakeSandbox, stepParallelism: 4 })).rejects.toMatchObject({ code: "infrastructure_failure" });
    expect(getRunState(h1.id)!.run.status).toBe("failed");
    expect(getRunState(h1.id)!.report).toBeUndefined();
    restore();
    restore = setTransport(scripted());
    const h2 = await createRun("acc_t", req("holdout", "q-h2", "agent-quota"), { config: c });
    expect(h2.id).not.toBe(h1.id); // the failed run did not consume the holdout
    const report = await executeRun(h2.id, { sandbox: fakeSandbox, stepParallelism: 4 });
    expect(getRunState(h2.id)!.run.status).toBe("done");
    expect(report!.counters.decisions).toBe(20);
  });

  it("survives a Keenable 429 on search: tool error goes back to the agent, step_error reported, run finishes", async () => {
    restore = setTransport(scripted());
    let n = 0;
    const flaky: Sandbox = {
      ...fakeSandbox,
      async search(ctx, q, m) {
        if (n++ % 2 === 0) throw Object.assign(new Error("rate limited"), { status: 429 });
        return fakeSandbox.search(ctx, q, m);
      },
    };
    const run = await createRun("acc_t", req("dev", "k-429", "agent-429"), { config: { ...cfg, agentId: "agent-429" } });
    const report = await executeRun(run.id, { sandbox: flaky, stepParallelism: 1, itemConcurrency: 1 });
    expect(getRunState(run.id)!.run.status).toBe("done");
    const errs = history(run.id).filter((e) => e.type === "step_error");
    expect(errs.length).toBeGreaterThan(0);
    expect(JSON.stringify(errs[0]!.data)).toMatch(/429/);
    expect(report!.counters.decisions).toBeGreaterThan(0);
  });

  it("survives malformed tool calls (repairs what it can, answers the rest with an error)", async () => {
    restore = setTransport(scripted({ malformed: true }));
    const run = await createRun("acc_t", req("dev", "k-mal", "agent-mal"), { config: { ...cfg, agentId: "agent-mal", maxToolCallsPerStep: 6 } });
    const report = await executeRun(run.id, { sandbox: fakeSandbox, stepParallelism: 4 });
    expect(getRunState(run.id)!.run.status).toBe("done");
    expect(report!.counters.decisions).toBe(20);
    const malformed = getRunState(run.id)!.toolCalls.filter((t) => "malformed" in t.args);
    expect(malformed).toHaveLength(20);
  });

  it("a whole-step timeout closes remaining items as flat", async () => {
    restore = setTransport(async (body, { signal }) => {
      await new Promise((r, rej) => {
        const t = setTimeout(r, 5_000);
        signal?.addEventListener("abort", () => (clearTimeout(t), rej(signal.reason)));
      });
      return scripted()(body, { timeoutMs: 1 });
    });
    const run = await createRun("acc_t", req("dev", "k-step", "agent-step"), { config: { ...cfg, agentId: "agent-step" } });
    const report = await executeRun(run.id, { sandbox: fakeSandbox, stepParallelism: 4, stepTimeoutMs: 50 });
    expect(report!.counters.decisions).toBe(0);
    expect(history(run.id).filter((e) => e.type === "step_error" && (e.data as { itemId?: string }).itemId)).toHaveLength(20);
  });

  it("holdout rules: needs a finished dev run of the same version, once per version, no diagnosis", async () => {
    restore = setTransport(scripted());
    const c = { ...cfg, agentId: "agent-h" };
    await expect(createRun("acc_t", req("holdout", "h0", "agent-h"), { config: c })).rejects.toBeInstanceOf(RunError);
    const dev = await createRun("acc_t", req("dev", "h-dev", "agent-h"), { config: c });
    await executeRun(dev.id, { sandbox: fakeSandbox, stepParallelism: 4 });
    const h1 = await createRun("acc_t", req("holdout", "h1", "agent-h"), { config: c });
    expect(h1.steps[0]).toBe("2025-10-01");
    const rep = await executeRun(h1.id, { sandbox: fakeSandbox, stepParallelism: 4 });
    expect(rep!.diagnosis).toEqual([]);
    expect(rep!.recommendations).toEqual([]);
    const h2 = await createRun("acc_t", req("holdout", "h2-other-key", "agent-h"), { config: c });
    expect(h2.id).toBe(h1.id);
  });
});

describe("orchestrator (crash and resume)", () => {
  it("a run left in 'running' after a restart resumes from its last closed step without replaying it", async () => {
    restore = setTransport(scripted());
    const c = { ...cfg, agentId: "agent-resume" };
    const run = await createRun("acc_t", req("dev", "k-resume", "agent-resume"), { config: c });
    await executeRun(run.id, { sandbox: fakeSandbox, stepParallelism: 1 });
    // rewrite the persisted file as if the process died after the first step
    const file = join(process.env.HARNESS_RUNS_DIR!, `${run.id}.json`);
    const st = JSON.parse(readFileSync(file, "utf8"));
    const first = st.run.steps[0];
    const firstIds = st.decisions.filter((d: { simDate: string }) => d.simDate === first).map((d: { id: string }) => d.id);
    st.decisions = st.decisions.filter((d: { simDate: string }) => d.simDate === first);
    st.checks = st.checks.filter((c: { decisionId: string }) => firstIds.includes(c.decisionId));
    st.stepsDone = [first];
    st.run.status = "running";
    st.run.currentStep = 1;
    delete st.report;
    writeFileSync(file, JSON.stringify(st));
    __resetForTests(true); // "restart": memory gone, reload from disk
    expect(getRunState(run.id)!.run.status).toBe("running");
    const ids = await resumeRuns({ sandbox: fakeSandbox, stepParallelism: 4 });
    expect(ids).toContain(run.id);
    await executeRun(run.id); // same in-flight promise
    const s2 = getRunState(run.id)!;
    expect(s2.run.status).toBe("done");
    expect(s2.decisions.filter((d) => d.simDate === first).map((d) => d.id).sort()).toEqual([...firstIds].sort());
    expect(s2.decisions).toHaveLength(20);
    expect(s2.report!.equity).toHaveLength(5);
  });
});

describe("orchestrator (external, pull mode)", () => {
  it("counts now against the external research budget", async () => {
    const run = await createRun("acc_x", { benchmarkId: "mini", kind: "dev", agent: { mode: "external", agentId: "ext-budget" }, idempotencyKey: "x-budget" });
    const step = await nextStep(run.id);
    if ("done" in step) throw new Error("expected an open step");
    for (let i=0;i<step.remainingToolCalls;i++) await callTool(run.id,"now");
    await expect(callTool(run.id,"now")).rejects.toThrow("step_budget_exhausted");
    await endStep(run.id);
  });

  it("rejects an in-flight response after its step closes without changing the new step", async () => {
    const run = await createRun("acc_x", { benchmarkId: "mini", kind: "dev", agent: { mode: "external", agentId: "ext-late" }, idempotencyKey: "x-late" });
    await nextStep(run.id);
    let release!: () => void;
    let started!: () => void;
    const waiting = new Promise<void>(r=>{started=r;});
    const delayed: Sandbox = {...fakeSandbox, async search(ctx,q,m) {
      started();
      await new Promise<void>(r=>{release=r;});
      return fakeSandbox.search(ctx,q,m);
    }};
    const module = await import("@/agents/demo/sandbox");
    const spy = vi.spyOn(module,"resolveSandbox").mockResolvedValue(delayed);
    try {
      const request=callTool(run.id,"search",{query:"late response"});
      const rejected=expect(request).rejects.toThrow("step_closed");
      await waiting;
      await endStep(run.id);
      const next=await nextStep(run.id);
      expect("done" in next).toBe(false);
      release();
      await rejected;
      expect(Object.keys(getRunState(run.id)!.seen)).toHaveLength(0);
      await endStep(run.id);
    } finally {spy.mockRestore();}
  });
  it("next_step → tools → submit → end_step until done", async () => {
    const run = await createRun("acc_x", { benchmarkId: "mini", kind: "dev", agent: { mode: "external", agentId: "ext-1" }, idempotencyKey: "x1" });
    // force the fake sandbox for this process
    const sb = await import("@/agents/demo/sandbox");
    const orig = sb.resolveSandbox;
    void orig;
    let steps = 0;
    for (;;) {
      const s = await nextStep(run.id);
      if ("done" in s) break;
      steps++;
      expect(s.universe).toHaveLength(5);
      await callTool(run.id, "now", {});
      await callTool(run.id, "submit_decision", { itemId: "NVDA", side: "long", confidence: 0.6, proofs: [], rationale: "memory" });
      await expect(callTool(run.id, "submit_decision", { itemId: "ZZZ", side: "long", confidence: 0.6, proofs: [], rationale: "x" })).rejects.toThrow(/universe/);
      const e = await endStep(run.id);
      expect(e.ok).toBe(true);
    }
    expect(steps).toBe(4);
    const st = getRunState(run.id)!;
    expect(st.run.status).toBe("done");
    expect(st.report!.counters.decisions).toBe(4);
    expect(st.report!.counters.memoryOnly).toBe(4);
    expect(st.report!.provenReturnPct).toBe(0);
  });
});

describe("tool-call parsing", () => {
  it("stops a multi-tool response after cancellation before it can submit", async () => {
    const controller=new AbortController();
    const submit=vi.fn(fakeSandbox.submit);
    const sb:Sandbox={...fakeSandbox,submit,async search(ctx,q,m){
      controller.abort(new Error("step timeout"));
      return fakeSandbox.search(ctx,q,m);
    }};
    restore=setTransport(async()=>({choices:[{message:{role:"assistant",content:"",tool_calls:[
      {id:"search",type:"function",function:{name:"search",arguments:'{"query":"news"}'}},
      {id:"submit",type:"function",function:{name:"submit_decision",arguments:'{"itemId":"NVDA","side":"long","confidence":1,"proofs":[],"rationale":"late"}'}}
    ]}}],usage:{prompt_tokens:1,completion_tokens:1}}));
    const result=await runItem(cfg,{id:"NVDA",label:"Nvidia"},{runId:"cancel",simDate:"2025-03-01",universe:["NVDA"],signal:controller.signal},sb,{seen:new Map(),onToolCall:()=>{},onDecision:()=>{}});
    expect(result.submitted).toBe(false);
    expect(result.decision.side).toBe("flat");
    expect(submit).not.toHaveBeenCalled();
  });
  it("repairs lenient JSON", () => {
    expect(parseArgs("{query: 'nvda',}")).toEqual({ query: "nvda" });
    expect(parseArgs('```json\n{"url":"https://a.b"}\n```')).toEqual({ url: "https://a.b" });
    expect(parseArgs('"{\\"a\\":1}"')).toEqual({ a: 1 });
    expect(parseArgs("%%%")).toBeNull();
  });
  it("extracts tool calls written as text", () => {
    const c = inlineToolCalls('<tool_call>{"name":"search","arguments":{"query":"btc"}}</tool_call>');
    expect(c[0]!.function.name).toBe("search");
    expect(JSON.parse(c[0]!.function.arguments)).toEqual({ query: "btc" });
  });
});
