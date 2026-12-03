import { randomUUID } from "node:crypto";
import { z } from "zod";
import type {
  Decision,
  SandboxPage,
  ToolCall,
  ToolName,
} from "../contracts/types";
import { config } from "../lib/config";
import { database } from "../lib/cache";
import { emit } from "../bench/events";
import * as api from "../lib/keenable/client";
import { available, boundary, evidence, saveEvidence } from "./store";

export interface RunContext {
  runId: string;
  simDate: string;
  universe: string[];
  remainingToolCalls: number;
  keenableKey?: string;
  signal?: AbortSignal;
  assertActive?: () => void;
  closed?: boolean;
  onToolCall?: (event: ToolCall) => void;
}
export class SandboxError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
function assertActive(ctx: RunContext) {
  ctx.signal?.throwIfAborted();
  ctx.assertActive?.();
  if (ctx.closed) throw new SandboxError(409, "step_closed");
}
function begin(
  ctx: RunContext,
  tool: ToolName,
  args: Record<string, unknown>,
): ToolCall {
  boundary(ctx.simDate);
  assertActive(ctx);
  if (ctx.remainingToolCalls <= 0)
    throw new SandboxError(429, "step_budget_exhausted");
  ctx.remainingToolCalls--;
  return {
    id: randomUUID(),
    runId: ctx.runId,
    simDate: ctx.simDate,
    tool,
    args,
    returnedUrls: [],
    blockedFuture: 0,
    cost: { keenableUsd: 0, llmUsd: 0, totalUsd: 0 },
    at: new Date().toISOString(),
  };
}
function finish(ctx: RunContext, event: ToolCall) {
  database()
    .prepare("INSERT INTO tool_calls VALUES (?,?)")
    .run(event.id, JSON.stringify(event));
  emit(ctx.runId, { type: "tool_call", data: event });
  ctx.onToolCall?.(event);
}
function charge(event: ToolCall, usd: number) {
  event.cost.keenableUsd += usd;
  event.cost.totalUsd += usd;
}
export async function now(ctx: RunContext) {
  const event = begin(ctx, "now", {});
  finish(ctx, event);
  return { simDate: ctx.simDate };
}
export async function search(
  ctx: RunContext,
  query: string,
  maxResults = 10,
): Promise<SandboxPage[]> {
  const event = begin(ctx, "search", { query, maxResults });
  try {
    z.string().trim().min(1).max(2000).parse(query);
    z.number().int().min(1).max(10).parse(maxResults);
    const date = boundary(ctx.simDate);
    let response;
    try {
      if (!config.KEENABLE_TIME_MACHINE_ENABLED)
        throw new api.ProviderError(403);
      response = await api.timeMachineSearch(query, date, {
        maxResults,
        apiKey: ctx.keenableKey,
      });
    } catch (error) {
      if (!(error instanceof api.ProviderError) || error.status !== 403)
        throw error;
      response = await api.search({
        query,
        maxResults,
        acquiredBefore: date,
        publishedBefore: date,
        apiKey: ctx.keenableKey,
      });
    }
    charge(event, response.usage.usd);
    assertActive(ctx);
    const pages = response.results
      .filter((p) => available(p, ctx.simDate))
      .map(({ content, ...p }) => p);
    event.blockedFuture = response.results.length - pages.length;
    event.returnedUrls = pages.map((p) => p.url);
    pages.forEach((p) => saveEvidence(ctx.runId, ctx.simDate, p));
    return pages;
  } finally {
    finish(ctx, event);
  }
}
export async function fetch(
  ctx: RunContext,
  url: string,
): Promise<SandboxPage> {
  const event = begin(ctx, "fetch", { url });
  try {
    z.string()
      .url()
      .refine((u) => /^https?:/.test(u))
      .parse(url);
    let page: SandboxPage | undefined;
    let fallback = !config.KEENABLE_TIME_MACHINE_ENABLED;
    if (!fallback) {
      try {
        const response = await api.timeMachineFetch(
          [url],
          boundary(ctx.simDate),
          { apiKey: ctx.keenableKey },
        );
        charge(event, response.usage.usd);
        page = response.results[0]?.page;
      } catch (error) {
        if (!(error instanceof api.ProviderError) || error.status !== 403)
          throw error;
        fallback = true;
      }
    }
    if (fallback) {
      const saved = evidence(ctx.runId, ctx.simDate, url);
      if (saved) page = { ...saved, content: saved.snippet };
    }
    assertActive(ctx);
    if (!page || !available(page, ctx.simDate)) {
      event.blockedFuture++;
      throw new SandboxError(404, "page_unavailable_at_simulated_date");
    }
    page = { ...page, content: (page.content ?? page.snippet).slice(0, 8000) };
    saveEvidence(ctx.runId, ctx.simDate, page);
    event.returnedUrls = [url];
    return page;
  } finally {
    finish(ctx, event);
  }
}
const inputSchema = z
  .object({
    itemId: z.string(),
    side: z.enum(["long", "short", "flat"]),
    confidence: z.number().min(0).max(1),
    proofs: z
      .array(
        z.object({ url: z.string().url(), quote: z.string().min(1).max(8000) }),
      )
      .max(10),
    rationale: z.string().max(12000),
  })
  .strict();
export async function submitDecision(
  ctx: RunContext,
  input: z.infer<typeof inputSchema>,
): Promise<Pick<Decision, "id">> {
  const event = begin(ctx, "submit_decision", {});
  try {
    const parsed = inputSchema.parse(input);
    if (!ctx.universe.includes(parsed.itemId))
      throw new SandboxError(400, "item_outside_universe");
    const decision: Decision = {
      ...parsed,
      id: randomUUID(),
      runId: ctx.runId,
      simDate: ctx.simDate,
      at: new Date().toISOString(),
    };
    try {
      database()
        .prepare("INSERT INTO decisions VALUES (?,?)")
        .run(decision.id, JSON.stringify(decision));
    } catch (error) {
      if ((error as { code?: string }).code?.startsWith("SQLITE_CONSTRAINT"))
        throw new SandboxError(409, "decision_already_submitted");
      throw error;
    }
    emit(ctx.runId, { type: "decision", data: decision });
    event.args = {
      decisionId: decision.id,
      itemId: decision.itemId,
      side: decision.side,
    };
    return { id: decision.id };
  } finally {
    finish(ctx, event);
  }
}
