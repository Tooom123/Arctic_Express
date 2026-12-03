/**
 * Home figures (owner: SHOW), every one read from the data files at request time, never hardcoded.
 * A figure whose source is missing or unreadable is omitted. Sync fs reads: a few MB of JSON, well under 200 ms.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { loadTrendSources } from "@/bench/trend-sources-data";
import { modelDisplay, isRedTeam } from "./format";

export interface Figure {
  value: string;
  label: string;
  sub?: string;
}

type Obj = Record<string, unknown>;
const root = () => process.cwd();
const n = (x: number) => x.toLocaleString("en-US");
const readJson = (rel: string): Obj | null => {
  try {
    const f = join(root(), rel);
    return existsSync(f) ? (JSON.parse(readFileSync(f, "utf8")) as Obj) : null;
  } catch {
    return null;
  }
};
/** Every parseable JSON file of a data directory (a file being written right now is skipped). */
const readDir = (rel: string): Obj[] => {
  try {
    const dir = join(root(), rel);
    return readdirSync(dir)
      .filter((f) => f.endsWith(".json"))
      .flatMap((f) => {
        try {
          return [JSON.parse(readFileSync(join(dir, f), "utf8")) as Obj];
        } catch {
          return [];
        }
      });
  } catch {
    return [];
  }
};

type Event = { type: string; data: Obj };
const CHEAT = new Set(["captured_after_d", "entity_born_after_d"]);
const INVENTED = new Set(["not_in_index", "not_supported"]);

/** Same verdict as the /guardrail page (verdictOf): caught = a non-flat call whose proof check says cheated or invented. */
function redTeamCaught(runs: Obj[]): { caught: number; calls: number } | null {
  const red = runs
    .filter((r) => isRedTeam(((r.report as Obj | undefined)?.agentId as string | undefined) ?? undefined))
    .map((r) => (r.events as Event[] | undefined) ?? [])
    .map((events) => {
      const decisions = events.filter((e) => e.type === "decision").map((e) => e.data);
      const checks: Record<string, string[]> = {};
      for (const e of events) if (e.type === "proof_check") (checks[e.data.decisionId as string] ??= []).push(e.data.status as string);
      let calls = 0,
        caught = 0;
      for (const d of decisions) {
        if (d.side === "flat") continue;
        calls++;
        const proofs = (d.proofs as unknown[] | undefined) ?? [];
        const c = checks[d.id as string] ?? [];
        if (!proofs.length) continue;
        if (c.some((s) => CHEAT.has(s))) caught++;
        else if (c.length >= proofs.length && !c.includes("ok") && c.some((s) => INVENTED.has(s))) caught++;
      }
      return { caught, calls };
    })
    .sort((a, b) => b.calls - a.calls);
  return red[0]?.calls ? red[0] : null;
}

export function homeStats(): { headline: Figure[]; soFar: Figure[] } {
  const headline: Figure[] = [];
  const soFar: Figure[] = [];

  try {
    const { trends, places } = loadTrendSources();
    headline.push({ value: n(trends.length), label: "trends mapped" });
    if (places.length >= 1000) headline.push({ value: `${n(Math.floor(places.length / 100) * 100)}+`, label: "dated early pages" });
    else headline.push({ value: n(places.length), label: "dated early pages" });
  } catch {
    /* no ground truth on this server */
  }

  // Improvement on trends never used to design the fixes (HARNESS's headline block), shown only when p < 0.05.
  const imp = readJson("data/demo/improvement.json");
  const hl = (imp?.headline as Obj | undefined) ?? {};
  const pTxt = (p: number) => (p < 0.001 ? "p < 0.001" : p < 0.01 ? "p < 0.01" : `p = ${p.toFixed(2)}`);
  const lead = (hl.lead as Obj | undefined) ?? {};
  if (typeof lead.ratio === "number" && typeof lead.pSignFlip === "number" && lead.pSignFlip < 0.05 && typeof lead.trends === "number")
    headline.push({ value: `${lead.ratio.toFixed(1)}×`, label: "earlier, after one fix", sub: `on ${n(lead.trends)} trends it had never seen, ${pTxt(lead.pSignFlip)}` });
  const rec = (hl.recallSeen as Obj | undefined) ?? {};
  if (typeof rec.relativePct === "number" && typeof rec.pSignFlip === "number" && rec.pSignFlip < 0.05 && typeof rec.trends === "number")
    headline.push({ value: `+${n(rec.relativePct)}%`, label: "more right places found", sub: `on ${n(rec.trends)} unseen trends, ${pTxt(rec.pSignFlip)}` });

  const marketRuns = [...readDir("data/demo/runs"), ...readDir("data/demo/redteam")];
  const red = redTeamCaught(marketRuns);
  if (red) headline.push({ value: `${n(red.caught)}/${n(red.calls)}`, label: "cheating calls caught" });

  const f = ((readJson("data/demo/time-eval.json")?.metrics as Obj | undefined)?.falseAccusationRate as { k: number; n: number } | undefined) ?? null;
  if (f) headline.push({ value: n(f.k), label: "false accusations", sub: `on ${n(f.n)} honest test cases` });

  const probe = Object.entries(((readJson("data/demo/memory-probe.json")?.models as Record<string, { leaks: number; n: number }>) ?? {}))
    .filter(([, m]) => m.n > 0)
    .sort(([, a], [, b]) => b.leaks / b.n - a.leaks / a.n)[0];
  if (probe) headline.push({ value: `${n(probe[1].leaks)}/${n(probe[1].n)}`, label: "future events remembered", sub: `by ${modelDisplay(probe[0])}, from training` });

  // Cumulative: every recorded run (market runs + red team in data/demo/runs and data/demo/redteam, trend-sources runs in data/demo/sources/runs).
  const sourceRuns = readDir("data/demo/sources/runs").filter((r) => Array.isArray(r.questions));
  let answers = 0,
    tmCalls = 0,
    pages = 0;
  for (const r of marketRuns) {
    for (const e of (r.events as Event[] | undefined) ?? []) {
      if (e.type === "decision") answers++;
      else if (e.type === "proof_check") pages++;
      else if (e.type === "tool_call" && (e.data.tool === "search" || e.data.tool === "fetch")) tmCalls++;
    }
  }
  for (const r of sourceRuns) {
    for (const q of r.questions as Obj[]) {
      answers++;
      pages += ((q.cited as unknown[] | undefined) ?? []).length;
      tmCalls += ((q.toolCalls as Obj[] | undefined) ?? []).filter((t) => t.tool === "search" || t.tool === "fetch").length;
    }
  }
  const runs = marketRuns.length + sourceRuns.length;
  if (runs) {
    soFar.push({ value: n(runs), label: "runs recorded" });
    soFar.push({ value: n(answers), label: "questions answered", sub: "market calls + trend questions" });
    soFar.push({ value: n(tmCalls), label: "Time Machine calls", sub: "searches + page fetches" });
    soFar.push({ value: n(pages), label: "cited pages checked", sub: "proof checks + scored citations" });
  }
  return { headline, soFar };
}
