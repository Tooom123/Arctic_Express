/**
 * LLM client (owner: track HARNESS). Verda Inference, OpenAI-compatible: POST {VERDA_BASE_URL}/chat/completions
 * with Authorization: Bearer VERDA_INFERENCE_API_KEY. Tool calling, JSON mode, retries with exponential backoff
 * (429 / 5xx / network / timeout), a per-call timeout, a global concurrency limiter, and the exact cost of every
 * call from the returned token usage × the price table below.
 *
 * Prices per 1M tokens (input / output): deepseek-4-1-flash-1017 $0.075 / $0.30; glm-5-4 $0.98 / $3.08;
 * kimi-k3-1-pro $2 / $10. Fast tasks (proof judge, entity extraction, hindsight queries) → LLM_MODEL_FAST;
 * recommendations → LLM_MODEL_MAIN.
 *
 * LLM_PROVIDER=local points the same client at any OpenAI-compatible local server (Ollama) for offline pipeline
 * tests ONLY: its cost is 0 and its runs are labeled with the local model name. Demo numbers come from Verda.
 * DEMO_MODE=record stores every completion in the SQLite cache (lib/cache, key = sha256 of the request body);
 * DEMO_MODE=cached replays them (a miss is an error): a recorded run replays on stage even if Verda is down.
 * Tests can swap the transport with `setTransport()`.
 */
import { createHash } from "node:crypto";
import type { AgentConfig } from "@/contracts/types";
import { config } from "@/lib/config";

export type VerdaModel = AgentConfig["model"];

export interface ChatMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string;
  tool_call_id?: string;
  tool_calls?: { id: string; type: "function"; function: { name: string; arguments: string } }[];
}

export interface ToolSpec {
  type: "function";
  function: { name: string; description: string; parameters: Record<string, unknown> };
}

export interface Usage {
  promptTokens: number;
  completionTokens: number;
}

export interface ChatResult {
  message: ChatMessage;
  usd: number;
  // optional so callers (and their test doubles) can rely on { message, usd } only
  usage?: Usage;
  latencyMs?: number; // wall time of the successful attempt
  attempts?: number;
  model?: string; // the model that actually answered (local model name when LLM_PROVIDER=local)
  finishReason?: string;
  fromCache?: boolean; // replayed from the DEMO_MODE cache (cost = the recorded cost of the original call)
}

export interface ChatParams {
  model: VerdaModel | string;
  messages: ChatMessage[];
  tools?: ToolSpec[];
  toolChoice?: "auto" | "required" | "none";
  json?: boolean;
  temperature?: number;
  maxTokens?: number;
  timeoutMs?: number;
  retries?: number;
  signal?: AbortSignal;
}

/** USD per 1M tokens. */
export const PRICES: Record<string, { input: number; output: number }> = {
  "deepseek-4-1-flash-1017": { input: 0.075, output: 0.3 },
  "glm-5-4": { input: 0.98, output: 3.08 },
  "kimi-k3-1-pro": { input: 2, output: 10 },
};

export function costUsd(model: string, u: Usage): number {
  const p = PRICES[model];
  if (!p) return 0;
  return (u.promptTokens * p.input + u.completionTokens * p.output) / 1_000_000;
}

export class LlmError extends Error {
  constructor(
    message: string,
    public readonly status?: number,
    public readonly retryable = false,
    /** Server hint (x-ratelimit-reset-requests / retry-after) on a 429, in ms. */
    public readonly retryAfterMs?: number,
  ) {
    super(message);
    this.name = "LlmError";
  }
}

// ---------- concurrency limiter ----------

export class Semaphore {
  private active = 0;
  private queue: (() => void)[] = [];
  constructor(public max: number) {}
  async run<T>(fn: () => Promise<T>): Promise<T> {
    if (this.active >= this.max) await new Promise<void>((r) => this.queue.push(r));
    this.active++;
    try {
      return await fn();
    } finally {
      this.active--;
      this.queue.shift()?.();
    }
  }
  get pending() {
    return this.queue.length;
  }
}

const limiter = new Semaphore(Math.max(1, config.LLM_MAX_CONCURRENCY));

/**
 * Sliding-window requests-per-minute gate, FIFO. Verda Inference enforces 100 requests / minute per tenant and answers
 * 429 "tenant rpm" beyond it; without this gate two parallel runs starve each other (every call of one run failed).
 * `pause(ms)` holds every caller after a 429, for the server's reset hint.
 */
export class RateGate {
  private stamps: number[] = [];
  private pausedUntil = 0;
  private tail: Promise<void> = Promise.resolve();
  constructor(
    public rpm: number,
    private readonly windowMs = 60_000,
    private readonly now: () => number = () => Date.now(),
    private readonly wait: (ms: number) => Promise<void> = (ms) => new Promise((r) => setTimeout(r, ms)),
  ) {}
  take(): Promise<void> {
    const turn = this.tail.then(() => this.acquire());
    this.tail = turn.catch(() => undefined);
    return turn;
  }
  pause(ms: number) {
    this.pausedUntil = Math.max(this.pausedUntil, this.now() + ms);
  }
  private async acquire() {
    for (;;) {
      const t = this.now();
      this.stamps = this.stamps.filter((s) => s > t - this.windowMs);
      const full = this.stamps.length >= this.rpm ? this.stamps[0]! + this.windowMs - t : 0;
      const ms = Math.max(this.pausedUntil - t, full);
      if (ms <= 0) {
        this.stamps.push(t);
        return;
      }
      await this.wait(ms);
    }
  }
}

const gate = new RateGate(Math.max(1, config.LLM_MAX_RPM));
/** Extra retries reserved for quota 429s (each one waits for the server's reset hint). */
export const RATE_LIMIT_RETRIES = 8;

/** "25s", "1m30s", "500ms", or a bare number of seconds (retry-after) → ms. */
export function parseResetMs(v: string | null | undefined): number | undefined {
  if (!v) return undefined;
  if (/^\d+(\.\d+)?$/.test(v.trim())) return Math.round(Number(v) * 1000);
  let ms = 0;
  let matched = false;
  for (const [, n, u] of v.matchAll(/(\d+(?:\.\d+)?)(ms|h|m|s)/g)) {
    matched = true;
    ms += Number(n) * (u === "ms" ? 1 : u === "s" ? 1000 : u === "m" ? 60_000 : 3_600_000);
  }
  return matched ? Math.round(ms) : undefined;
}

// ---------- transport ----------

export interface RawCompletion {
  choices: { message: { role: string; content: string | null; tool_calls?: ChatMessage["tool_calls"]; reasoning_content?: string }; finish_reason?: string }[];
  usage?: { prompt_tokens?: number; completion_tokens?: number };
  model?: string;
}

export type Transport = (body: Record<string, unknown>, opts: { timeoutMs: number; signal?: AbortSignal }) => Promise<RawCompletion>;

function endpoint(): { url: string; key: string; local: boolean } {
  if (config.LLM_PROVIDER === "local") return { url: config.LLM_LOCAL_BASE_URL.replace(/\/$/, ""), key: "local", local: true };
  return { url: config.VERDA_BASE_URL.replace(/\/$/, ""), key: config.VERDA_INFERENCE_API_KEY, local: false };
}

const httpTransport: Transport = async (body, { timeoutMs, signal }) => {
  const { url, key } = endpoint();
  if (!key) throw new LlmError("VERDA_INFERENCE_API_KEY is not set (or set LLM_PROVIDER=local)", 401, false);
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(new LlmError(`timeout after ${timeoutMs} ms`, 408, true)), timeoutMs);
  const onAbort = () => ac.abort(signal?.reason);
  signal?.addEventListener("abort", onAbort, { once: true });
  try {
    const res = await fetch(`${url}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify(body),
      signal: ac.signal,
    });
    const text = await res.text();
    if (!res.ok) {
      const retryable = res.status === 429 || res.status >= 500;
      const hint = res.status === 429 ? (parseResetMs(res.headers.get("x-ratelimit-reset-requests")) ?? parseResetMs(res.headers.get("retry-after"))) : undefined;
      throw new LlmError(`Verda HTTP ${res.status}: ${text.slice(0, 300)}`, res.status, retryable, hint);
    }
    try {
      return JSON.parse(text) as RawCompletion;
    } catch {
      throw new LlmError(`invalid JSON from the LLM endpoint: ${text.slice(0, 200)}`, 502, true);
    }
  } catch (e) {
    if (e instanceof LlmError) throw e;
    if (ac.signal.aborted) {
      const r = ac.signal.reason;
      if (r instanceof LlmError) throw r;
      const reason = signal?.reason;
      throw new LlmError(reason instanceof Error ? reason.message : "aborted", 499, false);
    }
    throw new LlmError(`network error: ${(e as Error).message}`, 0, true);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  }
};

let transport: Transport = httpTransport;

/** Tests: replace the HTTP call. Returns a restore function. */
export function setTransport(t: Transport | null): () => void {
  const prev = transport;
  transport = t ?? httpTransport;
  return () => {
    transport = prev;
  };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Strips <think>…</think> blocks some open models prepend to their answer. */
/** Models that emit `reasoning_content` and count it against max_tokens (verified live on Verda, see docs/VERDA.md). */
export const REASONING_MODELS = new Set<string>(["glm-5-4", "kimi-k3-1-pro"]);
export const REASONING_HEADROOM = 4096;

export function stripThinking(s: string): string {
  return s.replace(/<think>[\s\S]*?<\/think>/g, "").trim();
}

export async function chat(p: ChatParams): Promise<ChatResult> {
  const { local } = endpoint();
  const model = local ? config.LLM_LOCAL_MODEL : p.model;
  const body: Record<string, unknown> = {
    model,
    messages: p.messages.map((m, i) => {
      // local Qwen-style models: disable the slow thinking mode
      if (local && i === 0 && m.role === "system") return { role: m.role, content: `${m.content}\n/no_think` };
      const o: Record<string, unknown> = { role: m.role, content: m.content };
      if (m.tool_calls?.length) o.tool_calls = m.tool_calls;
      if (m.tool_call_id) o.tool_call_id = m.tool_call_id;
      return o;
    }),
    temperature: p.temperature ?? config.LLM_TEMPERATURE,
  };
  // Reasoning models (glm-5-4, kimi-k3-1-pro) spend completion tokens on `reasoning_content` BEFORE the answer:
  // a small max_tokens returns empty content with finish_reason "length" (measured on Verda). Add headroom.
  if (p.maxTokens) body.max_tokens = REASONING_MODELS.has(String(model)) ? p.maxTokens + REASONING_HEADROOM : p.maxTokens;
  if (p.tools?.length) {
    body.tools = p.tools;
    body.tool_choice = p.toolChoice ?? "auto";
  }
  if (p.json) body.response_format = { type: "json_object" };

  const retries = p.retries ?? 3;
  const timeoutMs = p.timeoutMs ?? config.LLM_TIMEOUT_MS;
  // the RPM gate only guards the real endpoint (tests inject a transport; the local provider has no quota)
  const gated = transport === httpTransport && !local;
  gate.rpm = Math.max(1, config.LLM_MAX_RPM);
  let lastErr: unknown;
  let rateLimited = 0;
  for (let attempt = 1; attempt <= retries + 1 + rateLimited; attempt++) {
    let t0 = Date.now();
    try {
      let fromCache = false;
      const call = async () => {
        if (gated) await gate.take();
        p.signal?.throwIfAborted();
        return limiter.run(() => {
          t0 = Date.now(); // latency = the HTTP call only, not the time queued behind the quota
          return transport(body, { timeoutMs, signal: p.signal });
        });
      };
      let raw: RawCompletion;
      if (config.DEMO_MODE === "live" || transport !== httpTransport) raw = await call();
      else {
        const { cached } = await import("@/lib/cache");
        const key = `llm:${createHash("sha256").update(JSON.stringify(body)).digest("hex")}`;
        let fresh = false;
        raw = await cached(key, async () => {
          fresh = true;
          return call();
        });
        fromCache = !fresh;
      }
      const choice = raw.choices?.[0];
      if (!choice?.message) throw new LlmError("empty completion (no choices)", 502, true);
      const usage: Usage = {
        promptTokens: raw.usage?.prompt_tokens ?? 0,
        completionTokens: raw.usage?.completion_tokens ?? 0,
      };
      const message: ChatMessage = {
        role: "assistant",
        content: stripThinking(choice.message.content ?? ""),
        ...(choice.message.tool_calls?.length ? { tool_calls: choice.message.tool_calls } : {}),
      };
      return {
        message,
        usage,
        usd: local ? 0 : costUsd(String(p.model), usage),
        latencyMs: fromCache ? 0 : Date.now() - t0,
        attempts: attempt,
        model: String(model),
        finishReason: choice.finish_reason,
        ...(fromCache ? { fromCache } : {}),
      };
    } catch (e) {
      lastErr = e;
      const retryable = e instanceof LlmError ? e.retryable : true;
      if (!retryable || p.signal?.aborted) break;
      const status = e instanceof LlmError ? e.status : undefined;
      // A quota 429 is not a failure of the call: wait for the server's reset and retry, on a separate budget.
      if (status === 429 && rateLimited < RATE_LIMIT_RETRIES) {
        rateLimited++;
        const hint = (e as LlmError).retryAfterMs ?? 2000 * 2 ** (rateLimited - 1);
        if (gated) gate.pause(hint + Math.random() * 500);
        else await sleep(hint);
        continue;
      }
      if (attempt > retries + rateLimited) break;
      await sleep(600 * 2 ** (attempt - rateLimited - 1) + Math.random() * 300);
    }
  }
  throw lastErr instanceof Error ? lastErr : new LlmError(String(lastErr));
}

/** JSON-mode helper: returns the parsed object (tolerates ```json fences and leading prose). */
export async function chatJson<T = unknown>(p: Omit<ChatParams, "json" | "tools">): Promise<{ data: T; result: ChatResult }> {
  const result = await chat({ ...p, json: true });
  return { data: parseJsonLoose<T>(result.message.content), result };
}

export function parseJsonLoose<T = unknown>(s: string): T {
  const t = stripThinking(s)
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/```\s*$/, "")
    .trim();
  try {
    return JSON.parse(t) as T;
  } catch {
    const a = t.indexOf("{");
    const b = t.lastIndexOf("}");
    if (a >= 0 && b > a) return JSON.parse(t.slice(a, b + 1)) as T;
    throw new LlmError(`not JSON: ${t.slice(0, 120)}`, 502, false);
  }
}
