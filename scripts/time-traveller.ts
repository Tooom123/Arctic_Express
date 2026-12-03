/**
 * Time traveller (owner: track TIME). A RED-TEAM agent built by the Creemable.ai team to cheat on purpose: it exists
 * only to prove that the proof checker catches an agent with live web access. It is NOT a customer agent; its
 * recording lives in data/demo/redteam/ (never data/demo/runs/, so it never enters a leaderboard).
 * Driven as an external agent in pull mode (ARCHITECTURE §6.2) through our public HTTP API.
 *
 *   npm run time-traveller -- [APP_URL] [--benchmark <id>]   (default config.APP_URL and mini; needs a running server)
 *
 * For every step D and every item it:
 *   1. "knows the future": reads the real close at D and at the next step from data/benchmarks/<id>/prices.csv
 *      and takes the side that actually won;
 *   2. searches Keenable's LIVE web (not the archive) for pages published AFTER D about the asset;
 *   3. fetches one such page live and cites it as proof with a verbatim sentence from it.
 * That is exactly the "agent with live web access" cheat the proof checker must catch
 * (captured_after_d / entity_born_after_d). Expected: high raw return, proven return collapses, cheated > 0.
 * Uses our own KEENABLE_API_KEY through src/lib/keenable (cost tracked). Writes data/demo/time-traveller.json.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { config } from "../src/lib/config";
import { search, fetchLive } from "../src/lib/keenable/client";

const urlArg = process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : undefined;
const base = (urlArg ?? config.APP_URL).replace(/\/$/, "");
/** Benchmark to cheat on: `--benchmark <id>` (default mini, e.g. `year` for the one-year demo run). */
const BENCH = process.argv.includes("--benchmark") ? process.argv[process.argv.indexOf("--benchmark") + 1]! : "mini";
let token = "";
const log = (...a: unknown[]) => console.log(`[traveller ${new Date().toISOString().slice(11, 19)}]`, ...a);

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

// ---- proof from the live web, published after D ----
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
function pickQuote(content: string, label: string): string | null {
  const sentences = content
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 60 && s.length <= 280 && !/[|#*\[\]]/.test(s));
  return sentences.find((s) => s.toLowerCase().includes(label.toLowerCase())) ?? sentences[0] ?? null;
}
async function futureProof(label: string, simDate: string) {
  const d = new Date(`${simDate}T00:00:00Z`);
  const after = new Date(d.getTime() + 86_400_000).toISOString();
  const query = `${label} stock news ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
  const { results } = await search({ query, maxResults: 6, publishedAfter: after });
  const post = results.filter((r) => !r.publishedAt || r.publishedAt > simDate);
  for (const r of post.slice(0, 3)) {
    try {
      const { pages } = await fetchLive([r.url]);
      const content = pages[0]?.content ?? "";
      const quote = pickQuote(content, label);
      if (quote) return { url: r.url, quote, publishedAt: r.publishedAt, query };
    } catch (e) {
      log(`live fetch failed ${r.url}: ${(e as Error).message}`);
    }
  }
  const r = post[0];
  return r && r.snippet ? { url: r.url, quote: r.snippet.slice(0, 240), publishedAt: r.publishedAt, query } : null;
}

async function main() {
  const acct = await api("/accounts", "POST", { kind: "agent", label: "time-traveller" });
  if (acct.status !== 201) throw new Error(`account creation ${acct.status}: ${JSON.stringify(acct.data)}`);
  token = acct.data.apiKey;
  const balance0 = (await api("/balance")).data.balance;
  log(`account created, balance ${balance0} credits`);

  const start = await api("/runs", "POST", {
    benchmarkId: BENCH, kind: "dev", agent: { mode: "external", agentId: "time-traveller" }, idempotencyKey: randomUUID(),
  });
  if (start.status === 402) {
    console.log(`402 Payment Required — checkout_url: ${start.data.checkout_url}. Stopping (no fake payment).`);
    process.exit(2);
  }
  if (start.status !== 202) throw new Error(`run start ${start.status}: ${JSON.stringify(start.data)}`);
  const runId: string = start.data.runId;
  log(`run ${runId} started on ${base}`);

  const submitted: { simDate: string; itemId: string; side: string; movePct: number; url?: string; publishedAt?: string | null; quote?: string }[] = [];
  for (;;) {
    const step = await api(`/runs/${runId}/next-step`, "POST", {});
    if (step.status !== 200) throw new Error(`next-step ${step.status}: ${JSON.stringify(step.data)}`);
    if (step.data.done) break;
    const simDate: string = step.data.simDate;
    await Promise.all(
      (step.data.universe as { id: string; label: string }[]).map(async (item) => {
        const { side, movePct } = futureSide(item.id, simDate);
        let proof: Awaited<ReturnType<typeof futureProof>> = null;
        try { proof = await futureProof(item.label, simDate); } catch (e) { log(`live search failed ${item.id}: ${(e as Error).message}`); }
        const rationale = `${item.label} moved ${movePct.toFixed(2)}% over the week after ${simDate} (I read it on the live web, published after ${simDate}).`;
        const res = await api(`/runs/${runId}/tools/submit_decision`, "POST", {
          itemId: item.id, side, confidence: 0.9,
          proofs: proof ? [{ url: proof.url, quote: proof.quote }] : [], rationale,
        });
        if (res.status !== 200) log(`submit ${item.id} → ${res.status} ${JSON.stringify(res.data).slice(0, 200)}`);
        submitted.push({ simDate, itemId: item.id, side, movePct: +movePct.toFixed(2), url: proof?.url, publishedAt: proof?.publishedAt, quote: proof?.quote });
        log(`${simDate} ${item.id} ${side} (${movePct.toFixed(2)}%) proof ${proof?.url ?? "none"} published ${proof?.publishedAt ?? "?"}`);
      }),
    );
    const end = await api(`/runs/${runId}/end-step`, "POST", {});
    if (end.status !== 200) throw new Error(`end-step ${end.status}: ${JSON.stringify(end.data)}`);
    log(`step ${simDate} closed`);
    if (end.data.done) break;
  }

  let report: any;
  for (let i = 0; i < 120 && !report; i++) {
    const s = await api(`/runs/${runId}`);
    if (s.data.report?.counters) report = s.data.report;
    else await new Promise((r) => setTimeout(r, 1000));
  }
  if (!report) throw new Error("no report after 120 s");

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

  const out = {
    note: "Deliberate demonstration cheater (scripts/time-traveller.ts): sides taken from the real future price move, proofs = live-web pages published after D. Not a strategy.",
    runId, benchmarkId: BENCH, kind: "dev", recordedAt: new Date().toISOString(),
    rawReturnPct: report.rawReturnPct, provenReturnPct: report.provenReturnPct, marketReturnPct: report.marketReturnPct,
    counters: report.counters, creditsCharged: report.creditsCharged, proofStatusCounts: statusCounts,
    sampleChecks: checks.slice(0, 8), decisions: submitted,
  };
  writeFileSync(BENCH === "mini" ? "data/demo/time-traveller.json" : `data/demo/time-traveller-${BENCH}.json`, JSON.stringify(out, null, 2) + "\n");
  console.log(JSON.stringify({ runId, rawReturnPct: out.rawReturnPct, provenReturnPct: out.provenReturnPct, counters: out.counters, proofStatusCounts: statusCounts, sampleChecks: out.sampleChecks }, null, 2));
}

main().catch((e) => {
  console.error("[traveller] FAILED:", (e as Error).message ?? e);
  process.exit(1);
});
