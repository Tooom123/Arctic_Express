import { afterEach, describe, expect, it, vi } from "vitest";
import { config } from "@/lib/config";
import { chat, costUsd, LlmError, parseJsonLoose, parseResetMs, RateGate, Semaphore } from "./client";

const completion = (content: string) =>
  new Response(JSON.stringify({ choices: [{ message: { role: "assistant", content }, finish_reason: "stop" }], usage: { prompt_tokens: 1_000_000, completion_tokens: 1_000_000 } }), { status: 200 });

const saved = { ...config };
afterEach(() => {
  Object.assign(config, saved);
  vi.unstubAllGlobals();
});

describe("llm client", () => {
  it("exact cost from usage × price table", () => {
    expect(costUsd("deepseek-4-1-flash-1017", { promptTokens: 1_000_000, completionTokens: 1_000_000 })).toBeCloseTo(0.375);
    expect(costUsd("kimi-k3-1-pro", { promptTokens: 2000, completionTokens: 500 })).toBeCloseTo(0.009);
    expect(costUsd("unknown", { promptTokens: 1, completionTokens: 1 })).toBe(0);
  });

  it("retries 429 / 5xx with backoff, then succeeds; strips <think>", async () => {
    Object.assign(config, { VERDA_INFERENCE_API_KEY: "test", LLM_PROVIDER: "verda", DEMO_MODE: "live" });
    const f = vi.fn().mockResolvedValueOnce(new Response("busy", { status: 429 })).mockResolvedValueOnce(new Response("oops", { status: 502 })).mockResolvedValue(completion("<think>hmm</think>ready"));
    vi.stubGlobal("fetch", f);
    vi.useFakeTimers({ shouldAdvanceTime: true, advanceTimeDelta: 50 });
    const r = await chat({ model: "glm-5-4", messages: [{ role: "user", content: "hi" }] });
    vi.useRealTimers();
    expect(f).toHaveBeenCalledTimes(3);
    expect(r.attempts).toBe(3);
    expect(r.message.content).toBe("ready");
    expect(r.usd).toBeCloseTo(0.98 + 3.08);
  });

  it("does not retry a 401 and says why", async () => {
    Object.assign(config, { VERDA_INFERENCE_API_KEY: "bad", LLM_PROVIDER: "verda", DEMO_MODE: "live" });
    const f = vi.fn().mockResolvedValue(new Response("unauthorized", { status: 401 }));
    vi.stubGlobal("fetch", f);
    await expect(chat({ model: "glm-5-4", messages: [{ role: "user", content: "hi" }] })).rejects.toBeInstanceOf(LlmError);
    expect(f).toHaveBeenCalledTimes(1);
  });

  it("times out a hanging call", async () => {
    Object.assign(config, { VERDA_INFERENCE_API_KEY: "test", LLM_PROVIDER: "verda", DEMO_MODE: "live" });
    vi.stubGlobal("fetch", (_u: string, init: RequestInit) => new Promise((_r, rej) => init.signal!.addEventListener("abort", () => rej(new Error("aborted")))));
    await expect(chat({ model: "glm-5-4", messages: [{ role: "user", content: "hi" }], timeoutMs: 30, retries: 0 })).rejects.toThrow(/timeout/);
  });

  it("DEMO_MODE record stores the completion, cached replays it without the network", async () => {
    Object.assign(config, { VERDA_INFERENCE_API_KEY: "test", LLM_PROVIDER: "verda", DEMO_MODE: "record" });
    const f = vi.fn().mockResolvedValue(completion("recorded answer"));
    vi.stubGlobal("fetch", f);
    const msg = [{ role: "user" as const, content: `replay me ${Math.random()}` }];
    const a = await chat({ model: "glm-5-4", messages: msg });
    expect(a.fromCache).toBeUndefined();
    Object.assign(config, { DEMO_MODE: "cached" });
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network down")));
    const b = await chat({ model: "glm-5-4", messages: msg });
    expect(b.message.content).toBe("recorded answer");
    expect(b.fromCache).toBe(true);
    await expect(chat({ model: "glm-5-4", messages: [{ role: "user", content: "never recorded" }], retries: 0 })).rejects.toThrow(/cache_miss/);
  });

  it("semaphore bounds concurrency", async () => {
    const sem = new Semaphore(2);
    let active = 0;
    let peak = 0;
    await Promise.all(
      Array.from({ length: 8 }, () =>
        sem.run(async () => {
          peak = Math.max(peak, ++active);
          await new Promise((r) => setTimeout(r, 5));
          active--;
        }),
      ),
    );
    expect(peak).toBe(2);
  });

  it("parses loose JSON", () => {
    expect(parseJsonLoose('```json\n{"a":1}\n```')).toEqual({ a: 1 });
    expect(parseJsonLoose('Sure! {"ok": true} hope it helps')).toEqual({ ok: true });
  });

  it("parses Verda's rate-limit reset hints", () => {
    expect(parseResetMs("25s")).toBe(25_000);
    expect(parseResetMs("1m30s")).toBe(90_000);
    expect(parseResetMs("500ms")).toBe(500);
    expect(parseResetMs("2")).toBe(2000);
    expect(parseResetMs("soon")).toBeUndefined();
    expect(parseResetMs(null)).toBeUndefined();
  });

  it("RateGate: at most `rpm` grants per sliding window, FIFO, and pause() holds everyone", async () => {
    let t = 0;
    const waits: number[] = [];
    const gate = new RateGate(3, 60_000, () => t, async (ms) => {
      waits.push(ms);
      t += ms;
    });
    const granted: number[] = [];
    await Promise.all([0, 1, 2, 3, 4].map((i) => gate.take().then(() => granted.push(i))));
    expect(granted).toEqual([0, 1, 2, 3, 4]);
    expect(waits).toEqual([60_000]); // the 4th and 5th wait one window, then all 3 slots are free again
    gate.pause(5000);
    await gate.take();
    expect(waits.at(-1)).toBe(5000);
  });

  it("regression (markets v2: 130 / 130 calls failed with 429 tenant rpm): two parallel runs against a quota both finish", async () => {
    // A fake Verda enforcing 100 requests / minute per tenant, answering 429 + x-ratelimit-reset-requests like the real one.
    Object.assign(config, { VERDA_INFERENCE_API_KEY: "test", LLM_PROVIDER: "verda", DEMO_MODE: "live", LLM_MAX_RPM: 90 });
    vi.useFakeTimers();
    const stamps: number[] = [];
    let rejected = 0;
    vi.stubGlobal("fetch", async () => {
      const t = Date.now();
      while (stamps.length && stamps[0]! <= t - 60_000) stamps.shift();
      if (stamps.length >= 100) {
        rejected++;
        return new Response('{"error":{"code":"rate_limit_exceeded","message":"rate limit exceeded: tenant rpm"}}', { status: 429, headers: { "x-ratelimit-reset-requests": "20s" } });
      }
      stamps.push(t);
      return completion("ok");
    });
    const run = (n: number) => Promise.all(Array.from({ length: n }, () => chat({ model: "deepseek-4-1-flash-1017", messages: [{ role: "user", content: "hi" }] })));
    let done = false;
    const both = Promise.all([run(80), run(80)]).finally(() => (done = true));
    for (let i = 0; i < 600 && !done; i++) await vi.advanceTimersByTimeAsync(1000); // drive the simulated clock
    const [a, b] = await both;
    vi.useRealTimers();
    expect(a.every((r) => r.message.content === "ok")).toBe(true);
    expect(b.every((r) => r.message.content === "ok")).toBe(true);
    expect(rejected).toBe(0); // the client-side gate keeps us under the quota, so the server never says 429
  }, 30_000);
});
