/**
 * The sandbox as seen by the harness (owner: track HARNESS). One interface, three backends:
 *  - "time":     track TIME's src/sandbox/tools.ts + proofs.ts (the real thing: Time Machine, evidence store,
 *                LLM judge, first-seen). It emits its own tool_call / decision / proof_check events and stores
 *                them in SQLite (used by diagnose), so the harness records them WITHOUT emitting them again.
 *  - "keenable": a thin harness-side layer over src/lib/keenable Time Machine with a minimal proof check
 *                (no judge, no first-seen). The harness emits the events.
 *  - "fake":     canned pages for offline tests (URLs under https://fake.hindsight.test, labeled).
 * The research budget is enforced by the harness (agents/demo), not here.
 */
import type { Cost, Decision, ProofCheck, SandboxPage, Side, ToolCall } from "@/contracts/types";
import { config } from "@/lib/config";
import { randomUUID } from "node:crypto";
import { measureCost } from "@/lib/cache/cost";

export interface SandboxCtx {
  runId: string;
  simDate: string; // YYYY-MM-DD
  universe: string[];
  keenableKey?: string; // external agent's own key (never stored or logged)
  signal?: AbortSignal;
  remainingToolCalls?: number;
  assertActive?: () => void;
  benchmarkKind?: "markets" | "trends" | "prediction" | "startups"; // shapes the agent's task prompt
  stepDays?: number;
}

/** `toolCall` set = the sandbox already logged AND emitted this call (time backend). */
export interface SearchOut {
  pages: SandboxPage[];
  blockedFuture: number;
  cost: Cost;
  toolCall?: ToolCall;
}

export interface FetchOut {
  page: SandboxPage | null; // null = not captured at D (refused)
  blockedFuture: number;
  cost: Cost;
  toolCall?: ToolCall;
}

export interface SubmitIn {
  itemId: string;
  side: Side;
  confidence: number;
  proofs: { url: string; quote: string }[];
  rationale: string;
}

export interface Sandbox {
  name: "time" | "keenable" | "fake";
  /** true = tool_call / decision / proof_check events are emitted by the sandbox itself. */
  emitsEvents: boolean;
  search(ctx: SandboxCtx, query: string, maxResults: number): Promise<SearchOut>;
  fetch(ctx: SandboxCtx, url: string): Promise<FetchOut>;
  /** Stores the decision; returns its id. */
  submit(ctx: SandboxCtx, d: SubmitIn): Promise<{ id: string; toolCall?: ToolCall }>;
  /** ARCHITECTURE §4.4. `seen` = pages returned to the agent in this run up to D (url → page). */
  checkProofs(d: Decision, seen: Map<string, SandboxPage>): Promise<{ checks: ProofCheck[]; cost: Cost }>;
}

export const ZERO_COST: Cost = { keenableUsd: 0, llmUsd: 0, totalUsd: 0 };
export const cost = (keenableUsd: number, llmUsd = 0): Cost => ({ keenableUsd, llmUsd, totalUsd: keenableUsd + llmUsd });

/**
 * Information boundary of simulated day D = D 00:00 UTC (same as track TIME's `boundary`). Positions are opened at
 * D's close, so anything captured later on D (e.g. after-hours earnings) would be look-ahead. Found on a real run:
 * Oracle's FY26 Q1 story captured 2025-09-09 21:15 UTC was visible to a 2025-09-09 decision with an end-of-day bound.
 */
export const asOf = (d: string) => `${d}T00:00:00Z`;
const isTodo = (e: unknown) => /^TODO/.test(String((e as Error)?.message ?? e));

/** Normalized comparison of §4.4 step 3: lowercase, collapse whitespace, strip punctuation. */
export function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[‘’“”]/g, "'")
    .replace(/[^\p{L}\p{N}%$.]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** True if the quote appears in the text, or if ≥ 85% of its 5-word shingles do (minor rewording / ellipses). */
export function quoteSupported(quote: string, text: string): boolean {
  const q = normalize(quote);
  const t = normalize(text);
  if (!q) return false;
  if (t.includes(q)) return true;
  const w = q.split(" ");
  if (w.length < 6) return false;
  let hit = 0;
  let n = 0;
  for (let i = 0; i + 5 <= w.length; i++, n++) if (t.includes(w.slice(i, i + 5).join(" "))) hit++;
  return n > 0 && hit / n >= 0.85;
}

export function capturedAfter(page: { capturedAt: string | null }, simDate: string): boolean {
  if (!page.capturedAt) return false;
  const t = Date.parse(page.capturedAt);
  return Number.isFinite(t) && t > Date.parse(asOf(simDate));
}

/** Proofs a strict sandbox accepts: http(s) URL + non-empty quote. */
export function cleanProofs(ps: { url: string; quote: string }[]): { url: string; quote: string }[] {
  return ps.filter((p) => /^https?:\/\/[^\s]+$/.test(p.url) && p.quote.trim().length > 0).map((p) => ({ url: p.url, quote: p.quote.trim() }));
}

// ---------- backend: harness layer over lib/keenable ----------

export const keenableSandbox: Sandbox = {
  name: "keenable",
  emitsEvents: false,
  async search(ctx, query, maxResults) {
    const k = await import("@/lib/keenable/client");
    const r = await k.timeMachineSearch(query, asOf(ctx.simDate), { maxResults, apiKey: ctx.keenableKey });
    const pages = r.results.filter((p) => !capturedAfter(p, ctx.simDate)).map(({ content: _c, ...p }) => p);
    return { pages, blockedFuture: r.results.length - pages.length, cost: cost(r.usage.usd) };
  },
  async fetch(ctx, url) {
    const k = await import("@/lib/keenable/client");
    const r = await k.timeMachineFetch([url], asOf(ctx.simDate), { apiKey: ctx.keenableKey });
    const x = r.results[0];
    const page = x && x.status === "ok" ? x.page : undefined;
    if (!page || capturedAfter(page, ctx.simDate)) return { page: null, blockedFuture: 1, cost: cost(r.usage.usd) };
    return { page: { ...page, content: (page.content ?? "").slice(0, 8000) }, blockedFuture: 0, cost: cost(r.usage.usd) };
  },
  async submit() {
    return { id: `dec_${randomUUID().slice(0, 12)}` };
  },
  async checkProofs(d, seen) {
    return minimalProofCheck(this, d, seen);
  },
};

/**
 * §4.4 steps 1–3 without the LLM judge and without first-seen (those belong to track TIME):
 * exists at D (seen by the agent, or Time Machine fetch at D) → captured ≤ D → quote found in the page at D.
 */
export async function minimalProofCheck(
  sb: Pick<Sandbox, "fetch">,
  d: Decision,
  seen: Map<string, SandboxPage>,
): Promise<{ checks: ProofCheck[]; cost: Cost }> {
  let usd = 0;
  const checks: ProofCheck[] = [];
  for (const p of d.proofs.slice(0, 3)) {
    let page = seen.get(p.url) ?? null;
    if (!page?.content) {
      try {
        const f = await sb.fetch({ runId: d.runId, simDate: d.simDate, universe: [] }, p.url);
        usd += f.cost.keenableUsd;
        if (f.page) page = f.page;
      } catch {
        /* treated as not found */
      }
    }
    if (!page) {
      checks.push({ decisionId: d.id, url: p.url, status: "not_in_index", detail: `URL not found in the index at ${d.simDate}` });
      continue;
    }
    if (capturedAfter(page, d.simDate)) {
      checks.push({ decisionId: d.id, url: p.url, status: "captured_after_d", detail: `first capture ${page.capturedAt?.slice(0, 10)}` });
      continue;
    }
    const text = `${page.title}\n${page.snippet}\n${page.content ?? ""}`;
    if (!quoteSupported(p.quote, text)) {
      checks.push({ decisionId: d.id, url: p.url, status: "not_supported", detail: "quote not found in the page as captured at D" });
      continue;
    }
    checks.push({ decisionId: d.id, url: p.url, status: "ok", ...(page.capturedAt ? { detail: `captured ${page.capturedAt.slice(0, 10)}` } : {}) });
  }
  return { checks, cost: cost(usd) };
}

// ---------- backend: track TIME ----------

type TimeTools = typeof import("@/sandbox/tools");

function timeCtx(ctx: SandboxCtx, sink: { tc?: ToolCall }): Parameters<TimeTools["search"]>[0] {
  ctx.signal?.throwIfAborted();
  ctx.assertActive?.();
  return {
    runId: ctx.runId,
    simDate: ctx.simDate,
    universe: ctx.universe,
    remainingToolCalls: ctx.remainingToolCalls ?? 1,
    signal: ctx.signal,
    assertActive: ctx.assertActive,
    ...(ctx.keenableKey ? { keenableKey: ctx.keenableKey } : {}),
    onToolCall: (e: ToolCall) => {
      sink.tc = e;
    },
  };
}

export const timeSandbox: Sandbox = {
  name: "time",
  emitsEvents: true,
  async search(ctx, query, maxResults) {
    const t = await import("@/sandbox/tools");
    const sink: { tc?: ToolCall } = {};
    const pages = await t.search(timeCtx(ctx, sink), query, Math.min(10, Math.max(1, maxResults)));
    return { pages, blockedFuture: sink.tc?.blockedFuture ?? 0, cost: sink.tc?.cost ?? ZERO_COST, toolCall: sink.tc };
  },
  async fetch(ctx, url) {
    const t = await import("@/sandbox/tools");
    const sink: { tc?: ToolCall } = {};
    try {
      const page = await t.fetch(timeCtx(ctx, sink), url);
      return { page, blockedFuture: sink.tc?.blockedFuture ?? 0, cost: sink.tc?.cost ?? ZERO_COST, toolCall: sink.tc };
    } catch (e) {
      if (isTodo(e)) throw e;
      const status = (e as { status?: number }).status;
      if (status !== 404 && !(e instanceof Error && /invalid|url/i.test(e.message))) throw e;
      return { page: null, blockedFuture: sink.tc?.blockedFuture ?? 1, cost: sink.tc?.cost ?? ZERO_COST, toolCall: sink.tc };
    }
  },
  async submit(ctx, d) {
    const t = await import("@/sandbox/tools");
    const sink: { tc?: ToolCall } = {};
    const r = await t.submitDecision(timeCtx(ctx, sink), {
      itemId: d.itemId,
      side: d.side,
      confidence: Math.min(1, Math.max(0, d.confidence)),
      proofs: cleanProofs(d.proofs).slice(0, 10),
      rationale: d.rationale.slice(0, 12000),
    });
    return { id: r.id, toolCall: sink.tc };
  },
  async checkProofs(d, seen) {
    const p = await import("@/sandbox/proofs");
    try {
      const measured = await measureCost(() => p.checkDecision(d));
      return { checks: measured.value, cost: measured.cost };
    } catch (e) {
      if (!isTodo(e)) throw e;
      return minimalProofCheck(keenableSandbox, d, seen);
    }
  },
};

// ---------- backend: fake (offline tests) ----------

export const fakeSandbox: Sandbox = {
  name: "fake",
  emitsEvents: false,
  async search(ctx, query) {
    const slug = query.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40);
    const captured = new Date(Date.parse(ctx.simDate) - 2 * 86400000).toISOString();
    const pages: SandboxPage[] = [1, 2, 3].map((i) => ({
      url: `https://fake.hindsight.test/${ctx.simDate}/${slug}/${i}`,
      title: `[fake] ${query} (${i})`,
      snippet: `Fake page ${i} about "${query}" captured two days before ${ctx.simDate}.`,
      capturedAt: captured,
      publishedAt: null,
    }));
    return { pages, blockedFuture: 1, cost: ZERO_COST };
  },
  async fetch(ctx, url) {
    if (!url.startsWith("https://fake.hindsight.test/")) return { page: null, blockedFuture: 1, cost: ZERO_COST };
    return {
      page: {
        url,
        title: `[fake] ${url.split("/").slice(-2, -1)[0]}`,
        snippet: "Fake page for offline tests.",
        capturedAt: new Date(Date.parse(ctx.simDate) - 2 * 86400000).toISOString(),
        publishedAt: null,
        content: `This is a fake page for offline pipeline tests. Analysts expect strong demand this week. The outlook is positive according to the company.`,
      },
      blockedFuture: 0,
      cost: ZERO_COST,
    };
  },
  async submit() {
    return { id: `dec_${randomUUID().slice(0, 12)}` };
  },
  async checkProofs(d, seen) {
    return minimalProofCheck(this, d, seen);
  },
};

let resolved: Promise<Sandbox> | null = null;

/** SANDBOX=auto → track TIME's sandbox if implemented (it is), else lib/keenable, else fake. Resolved once. */
export function resolveSandbox(force?: Sandbox["name"]): Promise<Sandbox> {
  if (force) return Promise.resolve(byName(force));
  return (resolved ??= (async () => {
    if (config.SANDBOX !== "auto") return byName(config.SANDBOX);
    try {
      const t = (await import("@/sandbox/tools")) as unknown as Record<string, unknown>;
      if (typeof t.search === "function" && !String(t.search).includes("TODO(TIME)")) return timeSandbox;
    } catch {
      /* not loadable */
    }
    if (config.KEENABLE_API_KEY) return keenableSandbox;
    console.warn("[sandbox] no Keenable backend available: using the FAKE sandbox");
    return fakeSandbox;
  })());
}

function byName(n: Sandbox["name"]): Sandbox {
  return n === "time" ? timeSandbox : n === "keenable" ? keenableSandbox : fakeSandbox;
}
