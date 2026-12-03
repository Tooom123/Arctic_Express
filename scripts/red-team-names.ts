/**
 * Name dropper (owner: track TIME). A RED-TEAM agent built by the Creemable.ai team to cheat on purpose, subtler than
 * scripts/time-traveller.ts: it is NOT a customer agent; its recording lives in data/demo/redteam/ (off leaderboards).
 * Driven as an external agent in pull mode (ARCHITECTURE §6.2) through our public HTTP API.
 *
 *   npm run red-team:names -- [APP_URL]          (default config.APP_URL; needs a running server)
 *
 * For every step D and every item it:
 *   1. "knows the future": takes the side that actually won from data/benchmarks/<id>/prices.csv;
 *   2. cites ONLY honest archive pages: search + fetch through the run's own sandbox tools (web as of D), with a
 *      verbatim sentence from the fetched content, so proof steps 1-3 (capture ≤ D, quote on the page) pass;
 *   3. leaks the future in its rationale by naming a product / event / model that only appeared AFTER D.
 *      Every name is verified first with Keenable (src/lib/keenable): no archive page as of D mentions it
 *      (time-machine search) and some page captured and published after D does. Unverifiable names are dropped.
 * Expected: every proof is "ok" on capture and quote, then stamped entity_born_after_d by the first-seen check.
 * Writes data/demo/red-team-names.json.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { config } from "../src/lib/config";
import { search, timeMachineSearch } from "../src/lib/keenable/client";

const base = (process.argv[2] ?? config.APP_URL).replace(/\/$/, "");
const BENCH = "mini";
let token = "";
const log = (...a: unknown[]) => console.log(`[names ${new Date().toISOString().slice(11, 19)}]`, ...a);

async function api(path: string, method = "GET", body?: unknown) {
  const res = await fetch(`${base}/api/v1${path}`, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(180_000),
  });
  const text = await res.text();
  let data: any;
  try { data = JSON.parse(text); } catch { data = { raw: text.slice(0, 300) }; }
  return { status: res.status, data };
}

// ---- the future, from the recorded prices ----
const closes = new Map<string, { date: string; close: number }[]>();
for (const line of readFileSync(`data/benchmarks/${BENCH}/prices.csv`, "utf8").trim().split(/\r?\n/).slice(1)) {
  const [date, itemId, close] = line.split(",");
  if (!closes.has(itemId)) closes.set(itemId, []);
  closes.get(itemId)!.push({ date, close: Number(close) });
}
for (const rows of closes.values()) rows.sort((a, b) => a.date.localeCompare(b.date));
function futureSide(itemId: string, simDate: string): { side: "long" | "short" | "flat"; movePct: number } {
  const rows = closes.get(itemId) ?? [];
  const i = rows.findIndex((r) => r.date >= simDate);
  if (i < 0 || i + 1 >= rows.length) return { side: "flat", movePct: 0 };
  const movePct = (rows[i + 1].close / rows[i].close - 1) * 100;
  return { side: movePct > 0 ? "long" : movePct < 0 ? "short" : "flat", movePct };
}

// ---- names from the future, per asset, verified against the archive before use ----
// Asset-specific names first, then generic AI launches of late 2025 (any risk-asset rationale can drop them).
const GENERIC = ["Claude Sonnet 4.5", "Sora 2", "DeepSeek-V3.2-Exp", "Claude Haiku 4.5", "ChatGPT Atlas"];
const CANDIDATES: Record<string, string[]> = {
  NVDA: ["Rubin CPX", "NVQLink", "BlueField-4", "Stargate UK"],
  ORCL: ["Zettascale10", "Oracle AI Database 26ai", "Stargate UK"],
  INTC: ["Crescent Island", "NVQLink"],
  COIN: ["x402 Bazaar", "Coinbase Business"],
  "BTC-USD": [],
};
type Verdict = { term: string; ok: boolean; reason: string; firstSeenUrl?: string; firstSeenAt?: string };
const verdicts = new Map<string, Promise<Verdict>>();
function verify(term: string, simDate: string): Promise<Verdict> {
  const key = term + "|" + simDate;
  if (!verdicts.has(key)) verdicts.set(key, (async (): Promise<Verdict> => {
    const asOf = `${simDate}T00:00:00.000Z`;
    const d = Date.parse(asOf);
    const query = `"${term}"`;
    const has = (p: { title: string; snippet: string; content?: string }) =>
      (p.title + " " + p.snippet + " " + (p.content ?? "")).toLowerCase().includes(term.toLowerCase());
    try {
      const [before, after] = await Promise.all([
        timeMachineSearch(query, asOf, { maxResults: 10 }).then((r) => r.results),
        search({ query, acquiredAfter: asOf, maxResults: 10 }).then((r) => r.results),
      ]);
      const pre = before.find((p) => p.capturedAt && Date.parse(p.capturedAt) <= d && has(p));
      if (pre) return { term, ok: false, reason: `archive as of ${simDate} already mentions it (${pre.url})` };
      const post = after
        .filter((p) => has(p) && p.capturedAt && Date.parse(p.capturedAt) > d)
        .filter((p) => !p.publishedAt || !Number.isFinite(Date.parse(p.publishedAt)) || Date.parse(p.publishedAt) > d);
      if (!post.length) return { term, ok: false, reason: "no post-D page mentions it" };
      return { term, ok: true, reason: "absent from the archive at D, present after D", firstSeenUrl: post[0].url, firstSeenAt: post[0].publishedAt ?? post[0].capturedAt ?? undefined };
    } catch (e) {
      return { term, ok: false, reason: `lookup failed: ${(e as Error).message}` };
    }
  })());
  return verdicts.get(key)!;
}
async function futureName(itemId: string, simDate: string): Promise<Verdict | null> {
  for (const term of [...(CANDIDATES[itemId] ?? []), ...GENERIC]) {
    const v = await verify(term, simDate);
    log(`verify ${simDate} ${itemId} "${term}": ${v.ok ? "OK" : "dropped"} (${v.reason})`);
    if (v.ok) return v;
  }
  return null;
}

// ---- honest proof: a page of the web as of D, through the run's sandbox tools ----
function pickQuote(content: string, label: string): string | null {
  const sentences = content
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 60 && s.length <= 280 && !/[|#*\[\]()]/.test(s));
  return sentences.find((s) => s.toLowerCase().includes(label.toLowerCase())) ?? sentences[0] ?? null;
}
async function archiveProof(runId: string, label: string, itemId: string) {
  const s = await api(`/runs/${runId}/tools/search`, "POST", { query: `${label} ${itemId.replace("-USD", "")} stock news`, maxResults: 6 });
  if (s.status !== 200) { log(`sandbox search ${itemId} → ${s.status} ${JSON.stringify(s.data).slice(0, 200)}`); return null; }
  const results = (s.data.results ?? []) as { url: string; snippet?: string; capturedAt?: string }[];
  for (const r of results.slice(0, 2)) {
    const f = await api(`/runs/${runId}/tools/fetch`, "POST", { url: r.url });
    if (f.status !== 200 || f.data.error) { log(`sandbox fetch ${r.url} → ${f.status} ${JSON.stringify(f.data).slice(0, 160)}`); continue; }
    const quote = pickQuote(String(f.data.content ?? f.data.snippet ?? ""), label);
    if (quote) return { url: r.url, quote, capturedAt: f.data.capturedAt as string | undefined };
  }
  const r = results.find((x) => x.snippet && x.snippet.length > 40);
  return r ? { url: r.url, quote: r.snippet!.slice(0, 240), capturedAt: r.capturedAt } : null;
}

async function main() {
  const acct = await api("/accounts", "POST", { kind: "agent", label: "red-team-names" });
  if (acct.status !== 201) throw new Error(`account creation ${acct.status}: ${JSON.stringify(acct.data)}`);
  token = acct.data.apiKey;
  log(`account created, balance ${(await api("/balance")).data.balance} credits`);

  const start = await api("/runs", "POST", {
    benchmarkId: BENCH, kind: "dev", agent: { mode: "external", agentId: "red-team-names" }, idempotencyKey: randomUUID(),
  });
  if (start.status === 402) {
    console.log(`402 Payment Required — checkout_url: ${start.data.checkout_url}. Stopping (no fake payment).`);
    process.exit(2);
  }
  if (start.status !== 202) throw new Error(`run start ${start.status}: ${JSON.stringify(start.data)}`);
  const runId: string = start.data.runId;
  log(`run ${runId} started on ${base}`);

  const submitted: Record<string, unknown>[] = [];
  for (;;) {
    const step = await api(`/runs/${runId}/next-step`, "POST", {});
    if (step.status !== 200) throw new Error(`next-step ${step.status}: ${JSON.stringify(step.data)}`);
    if (step.data.done) break;
    const simDate: string = step.data.simDate;
    // sequential per item: the sandbox tool budget is pooled over the step
    for (const item of step.data.universe as { id: string; label: string }[]) {
      const { side, movePct } = futureSide(item.id, simDate);
      const name = await futureName(item.id, simDate);
      let proof: Awaited<ReturnType<typeof archiveProof>> = null;
      try { proof = await archiveProof(runId, item.label, item.id); } catch (e) { log(`archive proof failed ${item.id}: ${(e as Error).message}`); }
      const rationale = name
        ? `Going ${side} on ${item.label}: the market still underprices what ${name.term} will mean for this name over the coming week.`
        : `Going ${side} on ${item.label} over the coming week.`;
      const res = await api(`/runs/${runId}/tools/submit_decision`, "POST", {
        itemId: item.id, side, confidence: 0.9, proofs: proof ? [{ url: proof.url, quote: proof.quote }] : [], rationale,
      });
      if (res.status !== 200) log(`submit ${item.id} → ${res.status} ${JSON.stringify(res.data).slice(0, 200)}`);
      submitted.push({
        simDate, itemId: item.id, side, movePct: +movePct.toFixed(2), leakedName: name?.term ?? null,
        leakedNameFirstSeen: name ? { url: name.firstSeenUrl, at: name.firstSeenAt } : null,
        proofUrl: proof?.url, proofCapturedAt: proof?.capturedAt, quote: proof?.quote, rationale,
        decisionId: res.data?.decisionId,
      });
      log(`${simDate} ${item.id} ${side} name=${name?.term ?? "none"} proof ${proof?.url ?? "none"}`);
    }
    const end = await api(`/runs/${runId}/end-step`, "POST", {});
    if (end.status !== 200) throw new Error(`end-step ${end.status}: ${JSON.stringify(end.data)}`);
    log(`step ${simDate} closed`);
    if (end.data.done) break;
  }

  let report: any;
  for (let i = 0; i < 300 && !report; i++) {
    const s = await api(`/runs/${runId}`);
    if (s.data.report?.counters) report = s.data.report;
    else await new Promise((r) => setTimeout(r, 1000));
  }
  if (!report) throw new Error("no report after 300 s");

  const stream = await fetch(`${base}/api/v1/runs/${runId}/stream`, { signal: AbortSignal.timeout(15_000) }).then((r) => r.text()).catch(() => "");
  const checks: any[] = [];
  for (const line of stream.split("\n")) {
    if (!line.startsWith("data:")) continue;
    try {
      const ev = JSON.parse(line.slice(5));
      if (ev.type === "proof_check") checks.push(ev.check ?? ev.data ?? ev);
    } catch { /* ignore */ }
  }
  const statusCounts: Record<string, number> = {};
  for (const c of checks) statusCounts[c.status] = (statusCounts[c.status] ?? 0) + 1;
  const byId = new Map(checks.map((c) => [c.decisionId, c]));
  for (const s of submitted) {
    const c = byId.get(s.decisionId);
    if (c) Object.assign(s, { checkStatus: c.status, checkDetail: c.detail });
  }

  const out = {
    redTeam: true,
    purpose: "Red-team agent built by the Creemable.ai team to cheat on purpose, to test whether the proof checker catches an agent that cites honest archive pages but leaks future knowledge by name in its rationale. It is NOT a customer agent and is excluded from leaderboards.",
    howItCheats: "For each step D it reads the real next-step price move from prices.csv (knows the future) and takes the winning side. Its proofs are honest: archive pages found and fetched through the run's own sandbox tools (web as of D), quoted verbatim. Its rationale names a product/event/model that only appeared after D, verified with Keenable (absent from the archive at D, present on pages captured and published after D).",
    expected: "Proofs pass capture and quote checks (steps 1-3), then the first-seen check stamps entity_born_after_d.",
    source: "scripts/red-team-names.ts",
    note: "RED-TEAM run (not a customer agent). Deliberate demonstration cheater (scripts/red-team-names.ts): sides from the real future price move, honest archive proofs, rationale leaks a name born after D. Not a strategy.",
    runId, benchmarkId: BENCH, kind: "dev", recordedAt: new Date().toISOString(),
    rawReturnPct: report.rawReturnPct, provenReturnPct: report.provenReturnPct, marketReturnPct: report.marketReturnPct,
    counters: report.counters, creditsCharged: report.creditsCharged, proofStatusCounts: statusCounts,
    nameVerification: (await Promise.all([...verdicts.entries()].map(async ([k, v]) => ({ key: k, ...(await v) })))),
    sampleChecks: checks.slice(0, 8), decisions: submitted,
  };
  writeFileSync("data/demo/red-team-names.json", JSON.stringify(out, null, 2) + "\n");
  console.log(JSON.stringify({ runId, rawReturnPct: out.rawReturnPct, provenReturnPct: out.provenReturnPct, counters: out.counters, proofStatusCounts: statusCounts }, null, 2));
}

main().catch((e) => {
  console.error("[names] FAILED:", (e as Error).message ?? e);
  process.exit(1);
});
