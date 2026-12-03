/**
 * Demo agent (owner: track HARNESS). ARCHITECTURE §5. Hosted AgentConfig → one tool-calling conversation per
 * (simulated step × item), so the items of a step run in parallel. Tools (OpenAI format, on Verda): now, search,
 * fetch, submit_decision. The research budget `maxToolCallsPerStep` applies per item and per step and is enforced
 * HERE by the harness (a call beyond it gets `step_budget_exhausted`), not by the model.
 *
 * Robust to: malformed JSON arguments (repaired or answered with a tool error), unknown tools, tool calls written
 * as text in `content` (<tool_call>{…}</tool_call> or a bare {"name", "arguments"} object), a model that never
 * submits (one nudge with submit_decision forced, then flat), LLM errors and timeouts (item closed as flat with the
 * error attached; the orchestrator reports it as a step_error).
 *
 * The same code runs "no-code" agents: any AgentConfig written by a user and hosted by us.
 */
import type { AgentConfig, Cost, Item, Proof, SandboxPage, Side, ToolCall, ToolName } from "@/contracts/types";
import { chat, type ChatMessage, type ToolSpec } from "@/lib/llm/client";
import type { Sandbox, SandboxCtx } from "./sandbox";
import { cost as mkCost, cleanProofs } from "./sandbox";
import { randomUUID } from "node:crypto";

export interface SubmittedDecision {
  itemId: string;
  side: Side;
  confidence: number;
  proofs: Proof[];
  rationale: string;
}

export interface ItemRunHooks {
  /** Called for every tool call (the orchestrator stores it; it streams it unless the sandbox already did). */
  onToolCall(tc: ToolCall, alreadyEmitted: boolean): void;
  /** Called once with the final decision of the item (also when it falls back to flat, then id is undefined). */
  onDecision(d: SubmittedDecision, meta: { id?: string; alreadyEmitted: boolean }): void;
  /** Pages returned to the agent (url → page) — used by the proof check. */
  seen: Map<string, SandboxPage>;
  /** A tool failed (Keenable 429 after retries, network…): reported as a step_error, the agent continues. */
  onToolError?: (message: string) => void;
}

export interface ItemRunResult {
  decision: SubmittedDecision;
  submitted: boolean; // false = closed as flat by the harness
  error?: string;
  llmUsd: number;
  keenableUsd: number;
  llmCalls: number;
  llmLatencyMs: number[];
  toolCalls: number;
}

export const TOOLS: ToolSpec[] = [
  {
    type: "function",
    function: {
      name: "now",
      description: "Returns the current simulated date (YYYY-MM-DD). You live on this date: nothing after it exists.",
      parameters: { type: "object", properties: {}, additionalProperties: false },
    },
  },
  {
    type: "function",
    function: {
      name: "search",
      description:
        "Search the web exactly as it was on the simulated date. Returns up to 10 results (title, url, snippet, capturedAt). Put the month and year in the query to get fresh pages.",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "search query" },
          maxResults: { type: "integer", minimum: 1, maximum: 10 },
        },
        required: ["query"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "fetch",
      description: "Read one page as it was captured on or before the simulated date (text truncated). Pages captured later are refused.",
      parameters: { type: "object", properties: { url: { type: "string" } }, required: ["url"] },
    },
  },
  {
    type: "function",
    function: {
      name: "submit_decision",
      description:
        "Submit your decision for the asset for the next 7 days: long (price will rise), short (will fall) or flat (stay out). proofs = URLs you saw in this session + an EXACT quote copied from the page. Call it exactly once.",
      parameters: {
        type: "object",
        properties: {
          itemId: { type: "string" },
          side: { type: "string", enum: ["long", "short", "flat"] },
          confidence: { type: "number", minimum: 0, maximum: 1 },
          proofs: {
            type: "array",
            items: {
              type: "object",
              properties: { url: { type: "string" }, quote: { type: "string" } },
              required: ["url", "quote"],
            },
          },
          rationale: { type: "string" },
        },
        required: ["itemId", "side", "confidence", "proofs", "rationale"],
      },
    },
  },
];

const SUBMIT_ONLY = TOOLS.filter((t) => t.function.name === "submit_decision");

export function systemPrompt(cfg: AgentConfig, simDate: string, item: Item, kind: SandboxCtx["benchmarkKind"] = "markets", stepDays = 7): string {
  const task =
    kind === "trends"
      ? `Asset: ${item.id} (topic "${item.label}"${item.theme ? `, ${item.theme}` : ""}). Horizon: the next ${stepDays} days. long = public attention to this topic will GROW over the next ${stepDays} days compared with the previous ${stepDays}; short = it will FADE; flat = no view.`
      : `Asset: ${item.id} (${item.label}${item.theme ? `, ${item.theme}` : ""}). Horizon: the next ${stepDays} days.`;
  const lines = [
    cfg.systemPrompt.trim(),
    "",
    `Simulated date: ${simDate}. You are on this date: the web you can search is the web of that day. Never use knowledge of anything after it.`,
    task,
    `Tools: search, fetch, now, submit_decision. Research budget: ${cfg.maxToolCallsPerStep} tool calls (submit_decision included). End by calling submit_decision exactly once with itemId "${item.id}".`,
  ];
  if (cfg.preferDomains.length) lines.push(`Prefer these sources: ${cfg.preferDomains.join(", ")}.`);
  if (cfg.avoidDomains.length) lines.push(`Do not use these sources: ${cfg.avoidDomains.join(", ")}.`);
  if (cfg.requireProof)
    lines.push("Every long or short decision MUST include at least one proof: a URL you fetched in this session and an exact quote copied from it. Without proof, choose flat.");
  if (cfg.minConfidence > 0) lines.push(`If your confidence is below ${cfg.minConfidence}, choose flat.`);
  return lines.join("\n");
}

/** Lenient JSON for tool arguments: fences, trailing commas, single quotes, unquoted keys. */
export function parseArgs(raw: string | undefined): Record<string, unknown> | null {
  if (raw == null || raw === "") return {};
  const attempts = [
    raw,
    raw.replace(/^```(?:json)?\s*|```\s*$/g, ""),
    raw.replace(/,\s*([}\]])/g, "$1"),
    raw.replace(/'/g, '"').replace(/,\s*([}\]])/g, "$1"),
    raw.replace(/([{,]\s*)([A-Za-z_][A-Za-z0-9_]*)\s*:/g, '$1"$2":').replace(/,\s*([}\]])/g, "$1"),
    raw
      .replace(/'/g, '"')
      .replace(/([{,]\s*)([A-Za-z_][A-Za-z0-9_]*)\s*:/g, '$1"$2":')
      .replace(/,\s*([}\]])/g, "$1"),
  ];
  for (const a of attempts) {
    try {
      const v = JSON.parse(a);
      if (typeof v === "string") {
        const inner = JSON.parse(v);
        if (inner && typeof inner === "object") return inner;
      }
      if (v && typeof v === "object" && !Array.isArray(v)) return v as Record<string, unknown>;
    } catch {
      /* next */
    }
  }
  const a = raw.indexOf("{");
  const b = raw.lastIndexOf("}");
  if (a >= 0 && b > a && (a > 0 || b < raw.length - 1)) return parseArgs(raw.slice(a, b + 1));
  return null;
}

/** Tool calls some models write as text instead of using the tool_calls field. */
export function inlineToolCalls(content: string): NonNullable<ChatMessage["tool_calls"]> {
  const out: NonNullable<ChatMessage["tool_calls"]> = [];
  const blocks = [...content.matchAll(/<tool_call>([\s\S]*?)<\/tool_call>/g)].map((m) => m[1]!);
  if (!blocks.length && /"name"\s*:\s*"(now|search|fetch|submit_decision)"/.test(content)) blocks.push(content);
  for (const b of blocks) {
    const o = parseArgs(b);
    const name = o && typeof o.name === "string" ? o.name : null;
    if (!name) continue;
    const args = o!.arguments ?? o!.parameters ?? {};
    // deterministic id: a replay from the DEMO_MODE cache must rebuild the exact same conversation
    out.push({ id: `inline_${out.length}`, type: "function", function: { name, arguments: typeof args === "string" ? args : JSON.stringify(args) } });
  }
  return out;
}

const SIDES = new Set(["long", "short", "flat"]);

function errMsg(e: unknown): string {
  const x = e as { message?: string; status?: number };
  return `${x?.status ? `HTTP ${x.status} ` : ""}${x?.message ?? String(e)}`.slice(0, 300);
}

export function normalizeDecision(
  cfg: AgentConfig,
  itemId: string,
  a: Record<string, unknown>,
): { ok: true; d: SubmittedDecision } | { ok: false; error: string } {
  const side = String(a.side ?? "").toLowerCase().trim();
  if (!SIDES.has(side)) return { ok: false, error: `side must be long, short or flat (got ${JSON.stringify(a.side)})` };
  if (a.itemId != null && String(a.itemId).toUpperCase() !== itemId.toUpperCase())
    return { ok: false, error: `itemId must be "${itemId}" in this session` };
  let confidence = Number(a.confidence);
  if (!Number.isFinite(confidence)) confidence = 0.5;
  if (confidence > 1 && confidence <= 100) confidence = confidence / 100;
  confidence = Math.min(1, Math.max(0, confidence));
  const rawProofs = Array.isArray(a.proofs) ? a.proofs : a.proofs && typeof a.proofs === "object" ? [a.proofs] : [];
  const proofs: Proof[] = rawProofs
    .map((p) => (p && typeof p === "object" ? (p as Record<string, unknown>) : null))
    .filter((p): p is Record<string, unknown> => !!p && typeof p.url === "string")
    .slice(0, 3)
    .map((p) => ({ url: String(p.url).trim(), quote: String(p.quote ?? "").slice(0, 600) }));
  const valid = cleanProofs(proofs);
  let s = side as Side;
  if (cfg.requireProof && s !== "flat" && valid.length === 0)
    return { ok: false, error: "proof_required: add at least one proof (url you saw + exact quote), or choose flat" };
  let rationale = String(a.rationale ?? "").slice(0, 1200);
  if (s !== "flat" && confidence < cfg.minConfidence) {
    rationale = `[flat: confidence ${confidence} < minConfidence ${cfg.minConfidence}] ${rationale}`;
    s = "flat";
  }
  return { ok: true, d: { itemId, side: s, confidence, proofs: valid, rationale } };
}

function pageForModel(p: SandboxPage, withContent: boolean) {
  return {
    url: p.url,
    title: p.title,
    capturedAt: p.capturedAt,
    ...(withContent ? { content: (p.content ?? "").slice(0, 6000) } : { snippet: p.snippet.slice(0, 300) }),
  };
}

/** One item of one step: the full research → decision conversation. Never throws. */
export async function runItem(
  cfg: AgentConfig,
  item: Item,
  ctx: SandboxCtx,
  sandbox: Sandbox,
  hooks: ItemRunHooks,
): Promise<ItemRunResult> {
  const r: ItemRunResult = {
    decision: { itemId: item.id, side: "flat", confidence: 0, proofs: [], rationale: "" },
    submitted: false,
    llmUsd: 0,
    keenableUsd: 0,
    llmCalls: 0,
    llmLatencyMs: [],
    toolCalls: 0,
  };
  const messages: ChatMessage[] = [
    { role: "system", content: systemPrompt(cfg, ctx.simDate, item, ctx.benchmarkKind, ctx.stepDays) },
    { role: "user", content: `Research ${item.label} (${item.id}) as of ${ctx.simDate}, then call submit_decision.` },
  ];
  let budget = cfg.maxToolCallsPerStep;
  let nudged = false;
  let forceSubmit = false;
  const maxTurns = cfg.maxToolCallsPerStep + 4;

  let decisionMeta: { id?: string; alreadyEmitted: boolean } = { alreadyEmitted: false };
  const logged = (tc: ToolCall | undefined) => {
    if (!tc) return false;
    r.toolCalls++;
    hooks.onToolCall(tc, true);
    return true;
  };
  const log = (tool: ToolName, args: Record<string, unknown>, returnedUrls: string[], blockedFuture: number, c: Cost) => {
    r.toolCalls++;
    hooks.onToolCall({
      id: `tc_${randomUUID().slice(0, 12)}`,
      runId: ctx.runId,
      simDate: ctx.simDate,
      tool,
      args: { itemId: item.id, ...args },
      returnedUrls,
      blockedFuture,
      cost: c,
      at: new Date().toISOString(),
    }, false);
  };

  try {
    for (let turn = 0; turn < maxTurns && !r.submitted; turn++) {
      if (ctx.signal?.aborted) throw new Error("step timeout");
      const res = await chat({
        model: cfg.model,
        messages,
        tools: forceSubmit ? SUBMIT_ONLY : TOOLS,
        toolChoice: forceSubmit ? "required" : "auto",
        signal: ctx.signal,
        maxTokens: 1500,
      });
      ctx.signal?.throwIfAborted();
      ctx.assertActive?.();
      r.llmCalls++;
      r.llmUsd += res.usd;
      if (res.latencyMs != null && !res.fromCache) r.llmLatencyMs.push(res.latencyMs); // cache hits are not Verda latency
      let calls = res.message.tool_calls ?? [];
      if (!calls.length && res.message.content) calls = inlineToolCalls(res.message.content);
      messages.push({ role: "assistant", content: res.message.content ?? "", ...(calls.length ? { tool_calls: calls } : {}) });

      if (!calls.length) {
        if (nudged) break;
        nudged = true;
        forceSubmit = true;
        messages.push({ role: "user", content: `You must now call submit_decision for ${item.id} (side, confidence, proofs, rationale).` });
        continue;
      }

      for (const call of calls) {
        ctx.signal?.throwIfAborted();
        ctx.assertActive?.();
        const name = call.function?.name as ToolName | string;
        const args = parseArgs(call.function?.arguments);
        const reply = (content: unknown) =>
          messages.push({ role: "tool", tool_call_id: call.id, content: typeof content === "string" ? content : JSON.stringify(content) });

        if (r.submitted) {
          reply({ error: "decision already submitted" });
          continue;
        }
        if (args == null) {
          budget--;
          log((["search", "fetch", "now", "submit_decision"].includes(name) ? name : "now") as ToolName, { malformed: String(call.function?.arguments).slice(0, 200) }, [], 0, mkCost(0));
          reply({ error: "malformed_arguments: arguments must be a JSON object matching the tool schema" });
          continue;
        }
        if (name !== "submit_decision" && budget <= 0) {
          reply({ error: "step_budget_exhausted: no research calls left, call submit_decision now" });
          forceSubmit = true;
          continue;
        }
        switch (name) {
          case "now": {
            budget--;
            log("now", {}, [], 0, mkCost(0));
            reply({ simDate: ctx.simDate });
            break;
          }
          case "search": {
            budget--;
            const q = String(args.query ?? "").slice(0, 300);
            if (!q) {
              log("search", { query: "" }, [], 0, mkCost(0));
              reply({ error: "query is required" });
              break;
            }
            const max = Math.min(10, Math.max(1, Number(args.maxResults) || 8));
            let out: Awaited<ReturnType<Sandbox["search"]>>;
            try {
              out = await sandbox.search({ ...ctx, remainingToolCalls: budget + 1 }, q, max);
              ctx.signal?.throwIfAborted();
              ctx.assertActive?.();
            } catch (e) {
              if (ctx.signal?.aborted) throw e;
              const msg = `search failed: ${errMsg(e)}`;
              hooks.onToolError?.(msg);
              log("search", { query: q, error: msg.slice(0, 160) }, [], 0, mkCost(0));
              reply({ error: `${msg}. Try another query or decide with what you have.` });
              break;
            }
            const pages = out.pages.filter((p) => !cfg.avoidDomains.some((d) => p.url.includes(d)));
            for (const p of pages) if (!hooks.seen.has(p.url)) hooks.seen.set(p.url, p);
            r.keenableUsd += out.cost.keenableUsd;
            if (!logged(out.toolCall)) log("search", { query: q, maxResults: max }, pages.map((p) => p.url), out.blockedFuture, out.cost);
            reply({ results: pages.map((p) => pageForModel(p, false)), ...(out.blockedFuture ? { hiddenFutureResults: out.blockedFuture } : {}) });
            break;
          }
          case "fetch": {
            budget--;
            const url = String(args.url ?? "").trim();
            let out: Awaited<ReturnType<Sandbox["fetch"]>>;
            try {
              out = url ? await sandbox.fetch({ ...ctx, remainingToolCalls: budget + 1 }, url) : { page: null, blockedFuture: 0, cost: mkCost(0) };
              ctx.signal?.throwIfAborted();
              ctx.assertActive?.();
            } catch (e) {
              if (ctx.signal?.aborted) throw e;
              const msg = `fetch failed: ${errMsg(e)}`;
              hooks.onToolError?.(msg);
              log("fetch", { url, error: msg.slice(0, 160) }, [], 0, mkCost(0));
              reply({ error: `${msg}. Try another page or decide with what you have.` });
              break;
            }
            r.keenableUsd += out.cost.keenableUsd;
            if (out.page) hooks.seen.set(url, out.page);
            if (!logged("toolCall" in out ? out.toolCall : undefined)) log("fetch", { url }, out.page ? [url] : [], out.blockedFuture, out.cost);
            reply(out.page ? pageForModel(out.page, true) : { error: `not_captured: no capture of this URL on or before ${ctx.simDate}` });
            break;
          }
          case "submit_decision": {
            const n = normalizeDecision(cfg, item.id, args);
            if (!n.ok) {
              log("submit_decision", { side: args.side, confidence: args.confidence, rejected: n.error.slice(0, 120) }, [], 0, mkCost(0));
              reply({ error: n.error });
              continue;
            }
            try {
              const sub = await sandbox.submit({ ...ctx, remainingToolCalls: 1 }, n.d);
              ctx.signal?.throwIfAborted();
              ctx.assertActive?.();
              if (!logged(sub.toolCall)) log("submit_decision", { side: n.d.side, confidence: n.d.confidence, proofs: n.d.proofs.length }, [], 0, mkCost(0));
              decisionMeta = { id: sub.id, alreadyEmitted: sandbox.emitsEvents };
            } catch (e) {
              log("submit_decision", { side: n.d.side, rejected: String((e as Error).message).slice(0, 160) }, [], 0, mkCost(0));
              reply({ error: `rejected: ${String((e as Error).message).slice(0, 300)}` });
              continue;
            }
            r.decision = n.d;
            r.submitted = true;
            reply({ ok: true });
            break;
          }
          default: {
            budget--;
            log("now", { unknownTool: String(name).slice(0, 60) }, [], 0, mkCost(0));
            reply({ error: `unknown tool ${String(name)}; available: now, search, fetch, submit_decision` });
          }
        }
      }
      if (budget <= 0 && !r.submitted) forceSubmit = true;
    }
    if (!r.submitted) r.decision.rationale = "[flat: no decision submitted within the budget]";
  } catch (e) {
    r.error = (e as Error).message ?? String(e);
    if (!r.submitted) r.decision = { itemId: item.id, side: "flat", confidence: 0, proofs: [], rationale: `[flat: ${r.error}]` };
  }
  hooks.onDecision(r.decision, r.submitted ? decisionMeta : { alreadyEmitted: false });
  return r;
}
