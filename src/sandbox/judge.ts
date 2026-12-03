import type { z } from "zod";
import { chat, type ChatParams } from "../lib/llm/client";
import { recordCost } from "../lib/cache/cost";
import { config } from "../lib/config";
import { setTimeout as sleep } from "node:timers/promises";

/**
 * Verda call with cost tracking. A 429 (tenant rate limit) is waited out (server hint or 2 s, 4 s, 8 s, 16 s):
 * a rate limit must never turn into a verdict against the agent.
 */
export async function trackedChat(params: ChatParams) {
  for (let attempt = 0; ; attempt++) {
    try {
      const result = await chat(params);
      recordCost("llmUsd", result.fromCache ? 0 : result.usd);
      return result;
    } catch (error) {
      const e = error as { status?: number; retryAfterMs?: number };
      if (e.status !== 429 || attempt >= 4) throw error;
      await sleep(Math.min(20_000, Math.max(e.retryAfterMs ?? 0, 2000 * 2 ** attempt)) + Math.random() * 500);
    }
  }
}

/** Extracts the first JSON object from an LLM reply (tolerates code fences and prose around it). */
export function extractJson(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const body = (fenced ? fenced[1]! : text).trim();
  try {
    return JSON.parse(body);
  } catch {
    const start = body.indexOf("{");
    const end = body.lastIndexOf("}");
    if (start >= 0 && end > start) return JSON.parse(body.slice(start, end + 1));
    throw new Error("llm_reply_not_json");
  }
}

/**
 * JSON-mode call validated by a zod schema. One retry on an unparsable or invalid reply,
 * with the validation error fed back to the model. Throws after the second failure.
 */
export async function judgeJson<S extends z.ZodType>(
  schema: S,
  messages: ChatParams["messages"],
  opts: { model?: string; maxTokens?: number } = {},
): Promise<z.infer<S>> {
  const model = opts.model ?? config.LLM_MODEL_FAST;
  let lastError = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    const result = await trackedChat({
      model,
      json: true,
      temperature: 0,
      ...(opts.maxTokens ? { maxTokens: opts.maxTokens } : {}),
      messages: attempt
        ? [...messages, { role: "user", content: "Your previous reply was invalid (" + lastError + "). Reply with the JSON object only." }]
        : messages,
    });
    try {
      return schema.parse(extractJson(result.message.content ?? ""));
    } catch (error) {
      lastError = (error as Error).message.slice(0, 300);
    }
  }
  throw new Error("llm_invalid_json: " + lastError);
}

/** Runs fn over items with at most `limit` in flight; keeps input order. */
export async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T, index: number) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]!, i);
    }
  });
  await Promise.all(workers);
  return out;
}
