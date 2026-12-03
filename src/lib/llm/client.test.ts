import { afterEach, describe, expect, it, vi } from "vitest";
import { config } from "@/lib/config";
import { chat, costUsd, LlmError, parseJsonLoose, Semaphore } from "./client";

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
});
