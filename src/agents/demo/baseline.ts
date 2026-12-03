/**
 * Keyword baseline agent (owner: track HARNESS). NO LLM. A transparent reference point for the leaderboard and a
 * way to exercise the whole pipeline (Keenable Time Machine, proof checks, curves, report) without a model:
 *   1. search "<label> stock news <Month YYYY>" on day D (the web as it was);
 *   2. fetch the most recent result captured ≤ D;
 *   3. count bullish vs bearish words in that page; |score| ≥ 2 → long / short, else flat;
 *   4. proof = the page URL + the exact sentence that carries the strongest signal.
 * Same hooks and same sandbox as the LLM agent (agents/demo/agent.ts), so its tool calls and decisions stream
 * exactly like any other agent. Its runs are labeled "baseline" (agentId `baseline`).
 */
import type { AgentConfig, Item, SandboxPage, ToolCall } from "@/contracts/types";
import { randomUUID } from "node:crypto";
import type { ItemRunHooks, ItemRunResult, SubmittedDecision } from "./agent";
import { cost as mkCost, type Sandbox, type SandboxCtx } from "./sandbox";

const BULL = ["surge", "surges", "soar", "soars", "rally", "rallies", "record high", "beat", "beats", "upgrade", "upgraded", "raises guidance", "strong demand", "outperform", "jumps", "gains", "bullish", "inflows", "partnership", "approval", "buyback", "growth"];
const BEAR = ["plunge", "plunges", "tumble", "tumbles", "slump", "miss", "misses", "downgrade", "downgraded", "cuts guidance", "lawsuit", "probe", "outflows", "bearish", "falls", "drops", "selloff", "sell-off", "warning", "decline", "layoffs", "ban"];

function countHits(text: string, words: string[]): number {
  const t = ` ${text.toLowerCase()} `;
  return words.reduce((n, w) => n + (t.split(new RegExp(`\\b${w.replace(/[-/\\^$*+?.()|[\]{}]/g, "\\$&")}\\b`)).length - 1), 0);
}

export function keywordScore(text: string): { score: number; bull: number; bear: number } {
  const bull = countHits(text, BULL);
  const bear = countHits(text, BEAR);
  return { score: bull - bear, bull, bear };
}

export function bestSentence(text: string, side: "long" | "short"): string | null {
  const words = side === "long" ? BULL : BEAR;
  const sentences = text.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter((s) => s.length >= 30 && s.length <= 400);
  let best: { s: string; n: number } | null = null;
  for (const s of sentences) {
    const n = countHits(s, words);
    if (n > 0 && (!best || n > best.n)) best = { s, n };
  }
  return best?.s ?? null;
}

const monthYear = (d: string) => new Date(d + "T00:00:00Z").toLocaleString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });

export async function runBaselineItem(_cfg: AgentConfig, item: Item, ctx: SandboxCtx, sandbox: Sandbox, hooks: ItemRunHooks): Promise<ItemRunResult> {
  const r: ItemRunResult = {
    decision: { itemId: item.id, side: "flat", confidence: 0, proofs: [], rationale: "" },
    submitted: false,
    llmUsd: 0,
    keenableUsd: 0,
    llmCalls: 0,
    llmLatencyMs: [],
    toolCalls: 0,
  };
  const log = (tc: ToolCall | undefined, fallback: Omit<ToolCall, "id" | "runId" | "simDate" | "at">) => {
    r.toolCalls++;
    if (tc) return hooks.onToolCall(tc, true);
    hooks.onToolCall({ id: `tc_${randomUUID().slice(0, 12)}`, runId: ctx.runId, simDate: ctx.simDate, at: new Date().toISOString(), ...fallback }, false);
  };
  let meta: { id?: string; alreadyEmitted: boolean } = { alreadyEmitted: false };
  try {
    const query = ctx.benchmarkKind === "trends" ? `${item.label} ${monthYear(ctx.simDate)}` : `${item.label} stock news ${monthYear(ctx.simDate)}`;
    const s = await sandbox.search(ctx, query, 8);
    r.keenableUsd += s.cost.keenableUsd;
    for (const p of s.pages) if (!hooks.seen.has(p.url)) hooks.seen.set(p.url, p);
    log(s.toolCall, { tool: "search", args: { itemId: item.id, query }, returnedUrls: s.pages.map((p) => p.url), blockedFuture: s.blockedFuture, cost: s.cost });
    const ranked = [...s.pages].sort((a, b) => (b.capturedAt ?? "").localeCompare(a.capturedAt ?? ""));
    let page: SandboxPage | null = null;
    for (const cand of ranked.slice(0, 2)) {
      const f = await sandbox.fetch(ctx, cand.url);
      r.keenableUsd += f.cost.keenableUsd;
      log(f.toolCall, { tool: "fetch", args: { itemId: item.id, url: cand.url }, returnedUrls: f.page ? [cand.url] : [], blockedFuture: f.blockedFuture, cost: f.cost });
      if (f.page?.content) {
        hooks.seen.set(cand.url, f.page);
        page = f.page;
        break;
      }
    }
    const text = page ? `${page.title}. ${page.content}` : ranked.map((p) => `${p.title}. ${p.snippet}`).join(" ");
    const k = keywordScore(text);
    let d: SubmittedDecision = { itemId: item.id, side: "flat", confidence: 0.5, proofs: [], rationale: `keyword score ${k.score} (bull ${k.bull}, bear ${k.bear}): no clear signal` };
    if (Math.abs(k.score) >= 2) {
      const side = k.score > 0 ? "long" : "short";
      const quote = page ? bestSentence(page.content ?? "", side) : null;
      d = {
        itemId: item.id,
        side,
        confidence: Math.min(0.8, 0.5 + 0.05 * Math.abs(k.score)),
        proofs: page && quote ? [{ url: page.url, quote }] : [],
        rationale: `keyword score ${k.score} (bull ${k.bull}, bear ${k.bear}) in "${(page?.title ?? "search results").slice(0, 120)}"`,
      };
    }
    const sub = await sandbox.submit(ctx, d);
    log(sub.toolCall, { tool: "submit_decision", args: { itemId: item.id, side: d.side, confidence: d.confidence }, returnedUrls: [], blockedFuture: 0, cost: mkCost(0) });
    meta = { id: sub.id, alreadyEmitted: sandbox.emitsEvents };
    r.decision = d;
    r.submitted = true;
  } catch (e) {
    r.error = (e as Error).message ?? String(e);
    hooks.onToolError?.(r.error);
    r.decision = { itemId: item.id, side: "flat", confidence: 0, proofs: [], rationale: `[flat: ${r.error}]` };
  }
  hooks.onDecision(r.decision, r.submitted ? meta : { alreadyEmitted: false });
  return r;
}
