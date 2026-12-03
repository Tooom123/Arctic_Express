/**
 * Autopilot (owner: MONEY). ARCHITECTURE §10. The agent improves itself THROUGH THE PUBLIC API like any customer:
 * it buys a dev run (credits reserved, 402 when out of credits), reads its report, applies an untried
 * recommendation (update_config → new version), and repeats within maxIterations / maxCredits. It stops after two
 * iterations without gain (> +1 point). Then holdout(v1) and holdout(best), once each.
 *
 * parallelBranches > 1: each iteration forks the agent N times; each branch applies a DIFFERENT recommendation and
 * replays the same past in parallel (N paid runs); the best branch continues. (boat forks when EXECUTOR=boat.)
 */
import crypto from "node:crypto";
import type { AgentConfig, AutopilotIteration, AutopilotSession, Recommendation, Report } from "@/contracts/types";
import { config } from "@/lib/config";
import { billingDb, nowIso } from "@/billing/store";
import { HindsightClient, PaymentRequiredError } from "@/api/client";
import { publishAutopilotEvent } from "@/api/events";

export interface AutopilotOptions {
  accountId: string;
  apiKey: string; // the caller's own key: the autopilot pays exactly like the agent would
  agentId: string;
  benchmarkId: string;
  maxIterations?: number;
  maxCredits?: number;
  parallelBranches?: number;
  baseUrl?: string;
}

function ensureTable() {
  const db = billingDb();
  // A legacy autopilot_sessions table (id, payload) may exist in older local databases: move it aside (as configs.ts does).
  const columns = db.prepare("PRAGMA table_info(autopilot_sessions)").all() as { name: string }[];
  if (columns.length && !columns.some((c) => c.name === "account_id")) db.exec("ALTER TABLE autopilot_sessions RENAME TO legacy_autopilot_sessions");
  db.exec(`CREATE TABLE IF NOT EXISTS autopilot_sessions (id TEXT PRIMARY KEY, account_id TEXT NOT NULL, session TEXT NOT NULL, updated_at TEXT NOT NULL)`);
  return db;
}

function save(accountId: string, s: AutopilotSession) {
  ensureTable()
    .prepare(`INSERT INTO autopilot_sessions (id, account_id, session, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET session=excluded.session, updated_at=excluded.updated_at`)
    .run(s.id, accountId, JSON.stringify(s), nowIso());
  publishAutopilotEvent(s.id, { type: "session", data: s });
}

/** At server start: sessions still "running" belonged to the previous process (their loop is gone). */
export function failOrphanSessions(): number {
  const db = ensureTable();
  const rows = db.prepare(`SELECT id, account_id, session FROM autopilot_sessions`).all() as { id: string; account_id: string; session: string }[];
  let n = 0;
  for (const r of rows) {
    const s = JSON.parse(r.session) as AutopilotSession;
    if (s.status !== "running") continue;
    s.status = "failed";
    db.prepare(`UPDATE autopilot_sessions SET session = ?, updated_at = ? WHERE id = ?`).run(JSON.stringify(s), nowIso(), r.id);
    n++;
  }
  return n;
}

export function getSession(id: string): { session: AutopilotSession; accountId: string } | null {
  const r = ensureTable().prepare(`SELECT session, account_id FROM autopilot_sessions WHERE id = ?`).get(id) as { session: string; account_id: string } | undefined;
  return r ? { session: JSON.parse(r.session), accountId: r.account_id } : null;
}

/** Creates the session and runs the loop in the background. Returns immediately. */
/** The most recent finished session with a holdout result (what /autopilot/demo opens), or null. */
export function latestFinishedSession(): string | null {
  const rows = ensureTable().prepare(`SELECT id, session FROM autopilot_sessions ORDER BY updated_at DESC LIMIT 50`).all() as { id: string; session: string }[];
  for (const r of rows) {
    const s = JSON.parse(r.session) as AutopilotSession;
    if (s.status === "done" && s.finalHoldout) return r.id;
  }
  return null;
}

export async function startAutopilot(o: AutopilotOptions): Promise<AutopilotSession> {
  const s: AutopilotSession = {
    id: `ap_${crypto.randomBytes(6).toString("hex")}`,
    agentId: o.agentId,
    benchmarkId: o.benchmarkId,
    status: "running",
    maxIterations: Math.min(8, Math.max(1, o.maxIterations ?? config.AUTOPILOT_MAX_ITERATIONS)),
    maxCredits: Math.max(1, o.maxCredits ?? config.AUTOPILOT_MAX_CREDITS),
    iterations: [],
  };
  save(o.accountId, s);
  void runLoop(o, s).catch((e) => {
    s.status = "failed";
    save(o.accountId, s);
    publishAutopilotEvent(s.id, { type: "status", data: { status: "failed", message: String((e as Error).message ?? e) } }, true);
  });
  return s;
}

const scoreOf = (r: Report | null) => r?.score ?? -Infinity;

async function runLoop(o: AutopilotOptions, s: AutopilotSession) {
  const api = new HindsightClient(o.baseUrl ?? config.APP_URL, o.apiKey);
  const branches = Math.min(4, Math.max(1, o.parallelBranches ?? 1));
  const status = (status: AutopilotSession["status"], message?: string, final = false) => {
    s.status = status;
    save(o.accountId, s);
    publishAutopilotEvent(s.id, { type: "status", data: { status, message } }, final);
  };
  const spent = () => s.iterations.reduce((n, it) => n + it.creditsSpent, 0);
  const tried = new Set<string>();

  /** One paid dev run of (agentId, version). */
  const devRun = async (agentId: string, version: number, label: string) => {
    const { runId } = await api.startRun({
      benchmarkId: o.benchmarkId,
      kind: "dev",
      agent: { mode: "hosted", agentId, configVersion: version },
      idempotencyKey: `${s.id}_${label}`,
    });
    const { run, report } = await api.waitRun(runId);
    return { runId, run, report };
  };

  let current: AgentConfig = await api.getConfig(o.agentId);
  const v1 = { agentId: current.agentId, version: current.version };
  let best: { agentId: string; version: number; score: number } = { ...v1, score: -Infinity };
  let lastReport: Report | null = null;
  let noGain = 0;

  try {
    // Iteration 0: baseline dev run.
    const base = await devRun(current.agentId, current.version, "it0");
    lastReport = base.report;
    const it0: AutopilotIteration = {
      configVersion: current.version,
      runId: base.runId,
      devScore: base.report?.score ?? 0,
      provenReturnPct: base.report?.provenReturnPct ?? 0,
      creditsSpent: base.run.creditsCharged,
    };
    s.iterations.push(it0);
    publishAutopilotEvent(s.id, { type: "iteration", data: it0 });
    best = { ...v1, score: scoreOf(base.report) };
    save(o.accountId, s);

    for (let i = 1; i < s.maxIterations; i++) {
      const recos = (lastReport?.recommendations ?? []).filter((r) => !tried.has(r.title)).slice(0, branches);
      // Budget: a dev run costs what the last one cost; never start runs the budget cannot cover.
      const perRun = Math.max(1, s.iterations[s.iterations.length - 1]?.creditsSpent ?? 1);
      if (spent() + perRun * Math.max(1, recos.length) > s.maxCredits) return finish("stopped_budget", `credit budget reached (${spent()}/${s.maxCredits} spent, next iteration ≈ ${perRun * Math.max(1, recos.length)})`);
      if (recos.length === 0) return finish("done", "no untried recommendation left");
      recos.forEach((r) => tried.add(r.title));

      // Each branch: its own agent (fork when parallel), one recommendation, one paid dev run, all in parallel.
      const results = await Promise.all(
        recos.map(async (reco: Recommendation, b) => {
          const agentId = branches > 1 && b > 0 ? (await api.forkAgent(current.agentId)).agentId : current.agentId;
          const cfg = await api.updateConfig(agentId, reco.patch, reco.title);
          const r = await devRun(agentId, cfg.version, `it${i}_b${b}`);
          return { reco, cfg, ...r };
        }),
      );
      for (const r of results) {
        const it: AutopilotIteration = {
          configVersion: r.cfg.version,
          runId: r.runId,
          devScore: r.report?.score ?? 0,
          provenReturnPct: r.report?.provenReturnPct ?? 0,
          appliedRecommendation: r.reco.title,
          creditsSpent: r.run.creditsCharged,
        };
        s.iterations.push(it);
        publishAutopilotEvent(s.id, { type: "iteration", data: it });
      }
      save(o.accountId, s);

      const winner = results.reduce((a, b) => (scoreOf(b.report) > scoreOf(a.report) ? b : a));
      current = winner.cfg;
      lastReport = winner.report;
      if (scoreOf(winner.report) > best.score + 1) {
        best = { agentId: winner.cfg.agentId, version: winner.cfg.version, score: scoreOf(winner.report) };
        noGain = 0;
      } else if (++noGain >= 2) {
        return finish("stopped_no_gain", "two iterations without gain");
      }
    }
    return finish("done", "max iterations reached");
  } catch (e) {
    if (e instanceof PaymentRequiredError) {
      return finish("stopped_budget", `out of credits — buy more: ${e.payment.checkout_url}`);
    }
    throw e;
  }

  /** Hidden period, once each: v1 and the best version. Nothing is learned from it. */
  async function finish(st: AutopilotSession["status"], message: string) {
    publishAutopilotEvent(s.id, { type: "status", data: { status: s.status, message: `${message} — running the hidden period` } });
    try {
      const hold = async (agentId: string, version: number, label: string) => {
        const { runId } = await api.startRun({ benchmarkId: o.benchmarkId, kind: "holdout", agent: { mode: "hosted", agentId, configVersion: version }, idempotencyKey: `${s.id}_${label}` });
        return (await api.waitRun(runId)).report ?? undefined;
      };
      s.baselineHoldout = await hold(v1.agentId, v1.version, "holdout_v1");
      save(o.accountId, s);
      if (best.agentId !== v1.agentId || best.version !== v1.version) s.finalHoldout = await hold(best.agentId, best.version, "holdout_best");
      else s.finalHoldout = s.baselineHoldout;
    } catch (e) {
      message += ` — hidden period not run: ${e instanceof PaymentRequiredError ? `out of credits (${e.payment.checkout_url})` : (e as Error).message}`;
    }
    status(st, message, true);
  }
}
