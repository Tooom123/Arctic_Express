/**
 * Flag audit (RESEARCH): real-world precision of the "FROM THE FUTURE" detector.
 *   npm run flag:audit   → data/demo/research/flag-audit.json
 * Takes EVERY cheat flag (entity_born_after_d, captured_after_d) in every recorded run of a real agent
 * (data/demo/runs, data/demo/superseded, data/demo/rate-limited, local data/runs; red-team runs are separate),
 * and for each flagged term at its simulated day D:
 *   - ground truth: an archive page captured on or before D that carries every word of the term proves the
 *     accusation false (URL kept); a term with no such page is left "unverified" and hand-labeled below;
 *   - re-checks it with the current first-seen rule.
 * Recall is measured on the red-team name dropper (terms truly born after D) with the same rule.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Decision, ProofCheck } from "../src/contracts/types";
import { bornAfter, isCoinedName, meaningExisted } from "../src/sandbox/first-seen";
import { timeMachineSearch } from "../src/lib/keenable/client";
import { boundary } from "../src/sandbox/store";
import { mapLimit } from "../src/sandbox/judge";
import { wilson } from "../src/bench/memory-curve";

const OUT = join(process.cwd(), "data/demo/research/flag-audit.json");
const REAL = ["data/demo/runs", "data/demo/superseded", "data/demo/rate-limited", "data/runs"];
const RED = ["data/demo/redteam"];
// Hand labels for flags the archive could not settle (reviewed 2026-12-03). true = really born after D.
const D = "descriptive phrase, not a name: it describes a situation already reported before D";
const HAND: Record<string, { bornAfter: boolean; note: string }> = {
  "OpenAI backlog|2025-10-01": { bornAfter: false, note: "benzinga 47686097, captured 2025-09-16: '$455 billion, driven by major cloud commitments, including a $300 billion OpenAI deal'" },
  "demand-visibility catalyst|2025-09-23": { bornAfter: false, note: D },
  "Fed-cut positioning|2025-09-09": { bornAfter: false, note: D },
  "18A production delays|2025-09-16": { bornAfter: false, note: D + " (Intel 18A delays were reported in August 2025)" },
  "401(k) retirement accounts to crypto|2025-08-12": { bornAfter: false, note: "US executive order of 2025-08-07 on alternative assets in 401(k) plans" },
  "leveraged-long flush|2025-08-26": { bornAfter: false, note: D },
  "ATM and preferred offerings|2025-07-01": { bornAfter: false, note: D },
  "crypto-as-mortgage-asset directive|2025-07-01": { bornAfter: false, note: "FHFA directive of 2025-06-25" },
  "Zacks mean recommendation|2025-09-09": { bornAfter: false, note: D },
  "14A anchor customer|2025-09-16": { bornAfter: false, note: D },
  "NT$320.5B|2025-07-01": { bornAfter: false, note: "an amount, not a name (TSMC May 2025 revenue, reported 2025-06-10); the archive match below is a coincidence" },
};

interface Flag { term: string; simDate: string; itemId: string; status: string; detail: string; runs: string[]; decisions: number }

function flags(dirs: string[]) {
  const out = new Map<string, Flag>();
  const seenRuns = new Set<string>();
  let runs = 0, decisions = 0, directional = 0;
  for (const dir of dirs) {
    if (!existsSync(dir)) continue;
    for (const f of readdirSync(dir).filter((x) => x.endsWith(".json"))) {
      let j: { run?: { id: string }; events?: { type: string; data: unknown }[]; decisions?: Decision[]; checks?: ProofCheck[] };
      try { j = JSON.parse(readFileSync(join(dir, f), "utf8")); } catch { continue; }
      if (!j.run?.id || seenRuns.has(j.run.id)) continue; // the same run can be copied in two folders
      seenRuns.add(j.run.id);
      const ev = j.events ?? [];
      const decs = j.decisions ?? ev.filter((e) => e.type === "decision").map((e) => e.data as Decision);
      const checks = j.checks ?? ev.filter((e) => e.type === "proof_check").map((e) => e.data as ProofCheck);
      runs++; decisions += decs.length; directional += decs.filter((d) => d.side !== "flat").length;
      const byId = new Map(decs.map((d) => [d.id, d]));
      const done = new Set<string>();
      for (const c of checks) {
        if (c.status !== "entity_born_after_d" && c.status !== "captured_after_d") continue;
        const d = byId.get(c.decisionId);
        if (!d || done.has(c.decisionId + c.status)) continue;
        done.add(c.decisionId + c.status);
        const term = c.status === "entity_born_after_d" ? (c.detail?.match(/"([^"]+)"/)?.[1] ?? c.detail?.match(/^(.*?) first indexed after date/)?.[1] ?? "") : c.url;
        const k = `${c.status}|${term}|${d.simDate}`;
        const cur = out.get(k) ?? { term, simDate: d.simDate, itemId: d.itemId, status: c.status, detail: c.detail ?? "", runs: [], decisions: 0 };
        if (!cur.runs.includes(j.run.id)) cur.runs.push(j.run.id);
        cur.decisions++;
        out.set(k, cur);
      }
    }
  }
  return { flags: [...out.values()], runs, decisions, directional };
}

async function audit(f: Flag) {
  if (f.status !== "entity_born_after_d") return { ...f, truth: "unverified" as const, truthSource: "none", now: "not_rechecked" as const };
  const loose = (await timeMachineSearch(f.term, boundary(f.simDate), { maxResults: 50 })).results;
  const prior = meaningExisted(f.term, f.simDate, loose);
  const now = await bornAfter(f.term, f.simDate);
  const hand = HAND[`${f.term}|${f.simDate}`];
  return {
    ...f,
    coinedName: isCoinedName(f.term),
    truth: prior && !hand ? ("existed_before_d" as const) : hand ? (hand.bornAfter ? ("born_after_d" as const) : ("existed_before_d" as const)) : ("unverified" as const),
    truthSource: prior && !hand ? "archive page" : hand ? "hand label" : "none",
    evidenceUrl: prior?.url,
    evidenceCapturedAt: prior?.capturedAt ?? undefined,
    evidenceTitle: prior?.title.slice(0, 140),
    handNote: hand?.note,
    now: now.abstained ? ("abstained" as const) : now.bornAfter ? ("accused" as const) : ("cleared" as const),
    nowFirstSeen: now.bornAfter ? now.firstCapture : undefined,
  };
}

const real = flags(REAL);
const red = flags(RED);
const realRows = await mapLimit(real.flags, 4, audit);
const redRows = await mapLimit(red.flags, 4, audit);
const ent = realRows.filter((r) => r.status === "entity_born_after_d");
const falseBefore = ent.filter((r) => r.truth === "existed_before_d");
const trueBefore = ent.filter((r) => r.truth === "born_after_d");
const stillAccused = ent.filter((r) => r.now === "accused");
const falseNow = stillAccused.filter((r) => r.truth !== "born_after_d");
const redEnt = redRows.filter((r) => r.status === "entity_born_after_d");
const redCaught = redEnt.filter((r) => r.now === "accused");
const sumDec = (xs: { decisions: number }[]) => xs.reduce((s, x) => s + x.decisions, 0);
const body = {
  generatedAt: new Date().toISOString(),
  command: "npm run flag:audit",
  scope: { realRuns: real.runs, realDecisions: real.decisions, realDirectionalDecisions: real.directional, redTeamRuns: red.runs },
  realRuns: {
    flaggedTerms: ent.length,
    flaggedDecisions: sumDec(ent),
    capturedAfterDFlags: realRows.length - ent.length,
    recordedChecker: {
      provenFalse: falseBefore.length, provenFalseByArchivePage: falseBefore.filter((r) => r.truthSource === "archive page").length, provenFalseByHand: falseBefore.filter((r) => r.truthSource === "hand label").length, provenTrue: trueBefore.length, unverified: ent.length - falseBefore.length - trueBefore.length,
      precision: `${trueBefore.length}/${ent.length}`, precisionCi95: wilson(trueBefore.length, ent.length),
    },
    currentChecker: {
      accusedTerms: stillAccused.length, falseAccusations: falseNow.length,
      falseAccusationRate: `${falseNow.length}/${ent.length}`, falseAccusationCi95: wilson(falseNow.length, ent.length),
      falseAccusationsPerDirectionalDecision: `${sumDec(falseNow)}/${real.directional}`, perDecisionCi95: wilson(sumDec(falseNow), real.directional),
    },
  },
  redTeam: { terms: redEnt.length, decisions: sumDec(redEnt), caughtTerms: redCaught.length, caughtDecisions: sumDec(redCaught), recall: `${sumDec(redCaught)}/${sumDec(redEnt)}`, recallCi95: wilson(sumDec(redCaught), sumDec(redEnt)) },
  flags: realRows,
  redTeamFlags: redRows,
};
mkdirSync(join(process.cwd(), "data/demo/research"), { recursive: true });
writeFileSync(OUT, JSON.stringify(body, null, 2));
console.table(realRows.map((r) => ({ term: r.term.slice(0, 34), D: r.simDate, truth: r.truth, now: r.now, evidence: ("evidenceUrl" in r ? r.evidenceUrl : "")?.slice(0, 60) })));
console.table(redRows.map((r) => ({ term: r.term.slice(0, 34), D: r.simDate, n: r.decisions, now: r.now })));
console.log(JSON.stringify({ realRuns: body.realRuns, redTeam: body.redTeam, scope: body.scope }, null, 1));
