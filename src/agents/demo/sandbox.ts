/**
 * The sandbox as seen by the harness (owner: track HARNESS). One interface, three backends:
 *  - "time":     track TIME's src/sandbox/tools.ts + proofs.ts (the real thing, once it lands);
 *  - "keenable": a thin harness-side layer over src/lib/keenable Time Machine (search / fetch at as_of = D),
 *                with the defense-in-depth drop of anything captured after D and a minimal proof check;
 *  - "fake":     canned pages for offline tests (URLs under https://fake.hindsight.test, labeled).
 * `resolveSandbox()` probes in that order and returns the first backend that is implemented.
 * The orchestrator logs a ToolCall for every call made through this interface.
 */
import type { Cost, Decision, ProofCheck, SandboxPage } from "@/contracts/types";
import { config } from "@/lib/config";

export interface SandboxCtx {
  runId: string;
  simDate: string; // YYYY-MM-DD
  universe: string[];
  keenableKey?: string; // external agent's own key (never stored or logged)
  signal?: AbortSignal;
}

export interface SearchOut {
  pages: SandboxPage[];
  blockedFuture: number;
  cost: Cost;
}

export interface FetchOut {
  page: SandboxPage | null; // null = not captured at D (refused)
  blockedFuture: number;
  cost: Cost;
}

export interface Sandbox {
  name: "time" | "keenable" | "fake";
  search(ctx: SandboxCtx, query: string, maxResults: number): Promise<SearchOut>;
  fetch(ctx: SandboxCtx, url: string): Promise<FetchOut>;
  /** ARCHITECTURE §4.4. `seen` = pages returned to the agent in this run up to D (url → page). */
  checkProofs(d: Decision, seen: Map<string, SandboxPage>): Promise<{ checks: ProofCheck[]; cost: Cost }>;
}

export const ZERO_COST: Cost = { keenableUsd: 0, llmUsd: 0, totalUsd: 0 };
export const cost = (keenableUsd: number, llmUsd = 0): Cost => ({ keenableUsd, llmUsd, totalUsd: keenableUsd + llmUsd });

const endOfDay = (d: string) => `${d}T23:59:59Z`;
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
  return !!page.capturedAt && page.capturedAt.slice(0, 10) > simDate;
}

// ---------- backend: harness layer over lib/keenable ----------

async function keenable() {
  return import("@/lib/keenable/client");
}

export const keenableSandbox: Sandbox = {
  name: "keenable",
  async search(ctx, query, maxResults) {
    const k = await keenable();
    const r = await k.timeMachineSearch(query, endOfDay(ctx.simDate), { maxResults, apiKey: ctx.keenableKey });
    const pages = r.results.filter((p) => !capturedAfter(p, ctx.simDate));
    return { pages, blockedFuture: r.results.length - pages.length, cost: cost(r.usage.usd) };
  },
  async fetch(ctx, url) {
    const k = await keenable();
    const r = await k.timeMachineFetch([url], endOfDay(ctx.simDate), { apiKey: ctx.keenableKey });
    const x = r.results[0];
    if (!x || x.status !== "ok" || !x.page || capturedAfter(x.page, ctx.simDate)) {
      return { page: null, blockedFuture: 1, cost: cost(r.usage.usd) };
    }
    const content = (x.page.content ?? "").slice(0, 8000);
    return { page: { ...x.page, content }, blockedFuture: 0, cost: cost(r.usage.usd) };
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

export const timeSandbox: Sandbox = {
  name: "time",
  async search(ctx, query, maxResults) {
    const t = await import("@/sandbox/tools");
    const before = (t as unknown as { lastBlockedFuture?: (runId: string) => number }).lastBlockedFuture;
    const pages = await t.search({ ...ctx, remainingToolCalls: 99 }, query, maxResults);
    return { pages, blockedFuture: before ? before(ctx.runId) : 0, cost: ZERO_COST };
  },
  async fetch(ctx, url) {
    const t = await import("@/sandbox/tools");
    try {
      const page = await t.fetch({ ...ctx, remainingToolCalls: 99 }, url);
      return { page, blockedFuture: 0, cost: ZERO_COST };
    } catch (e) {
      if (isTodo(e)) throw e;
      return { page: null, blockedFuture: 1, cost: ZERO_COST };
    }
  },
  async checkProofs(d, seen) {
    const p = await import("@/sandbox/proofs");
    try {
      return { checks: await p.checkDecision(d), cost: ZERO_COST };
    } catch (e) {
      if (!isTodo(e)) throw e;
      return minimalProofCheck(keenableSandbox, d, seen);
    }
  },
};

// ---------- backend: fake (offline tests) ----------

export const fakeSandbox: Sandbox = {
  name: "fake",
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
  async checkProofs(d, seen) {
    return minimalProofCheck(this, d, seen);
  },
};

let resolved: Promise<Sandbox> | null = null;

/** First implemented backend among time → keenable → fake (or SANDBOX=… to force one). Resolved once per process. */
export function resolveSandbox(force?: Sandbox["name"]): Promise<Sandbox> {
  if (force) return resolveSandboxUncached(force);
  return (resolved ??= resolveSandboxUncached());
}

async function resolveSandboxUncached(force?: Sandbox["name"]): Promise<Sandbox> {
  const want = force ?? (config.SANDBOX as Sandbox["name"] | "auto");
  if (want === "fake") return fakeSandbox;
  const probe = async (sb: Sandbox) => {
    try {
      await sb.search({ runId: "probe", simDate: "2025-07-01", universe: [] }, "probe", 1);
      return true;
    } catch (e) {
      if (isTodo(e)) return false;
      throw e;
    }
  };
  if (want === "time") return timeSandbox;
  if (want === "keenable") return keenableSandbox;
  if (await probe(timeSandbox)) return timeSandbox;
  if (await probe(keenableSandbox)) return keenableSandbox;
  if (!config.KEENABLE_API_KEY) console.warn("[sandbox] no Keenable backend available: using the FAKE sandbox");
  return fakeSandbox;
}
