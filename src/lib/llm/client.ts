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
      throw new LlmError(`Verda HTTP ${res.status}: ${text.slice(0, 300)}`, res.status, retryable);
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
    temperature: p.temperature ?? 0.2,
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
  let lastErr: unknown;
  for (let attempt = 1; attempt <= retries + 1; attempt++) {
    const t0 = Date.now();
    try {
      let fromCache = false;
      const call = () => limiter.run(() => transport(body, { timeoutMs, signal: p.signal }));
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
        latencyMs: Date.now() - t0,
        attempts: attempt,
        model: String(model),
        finishReason: choice.finish_reason,
        ...(fromCache ? { fromCache } : {}),
      };
    } catch (e) {
      lastErr = e;
      const retryable = e instanceof LlmError ? e.retryable : true;
      if (!retryable || attempt > retries || p.signal?.aborted) break;
      const status = e instanceof LlmError ? e.status : undefined;
      const base = status === 429 ? 2000 : 600;
      await sleep(base * 2 ** (attempt - 1) + Math.random() * 300);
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
