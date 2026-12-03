"use client";
/** Autopilot screen (ARCHITECTURE §10, §12 priority 2): the agent pays to improve itself. Real data only. */
import { useEffect, useState } from "react";
import type { AutopilotIteration, AutopilotSession, Report } from "@/contracts/types";
import { LaunchButton } from "../../_components/LaunchButton";
import { TxPanel, type TxRow } from "../../_components/TxPanel";
import { autopilotStreamUrl, getAutopilot, getBenchmarks, getDemoRuns, getRun, type RecordedSummary } from "../../_lib/api";
import { agentDisplay, int, modelDisplay } from "../../_lib/format";
import "../autopilot.css";
import { HiddenPeriod, type HoldoutSide } from "./HiddenPeriod";
import { Lineage, type LineageNode, type LineageRound } from "./Lineage";

const STATUS: Record<AutopilotSession["status"], string> = {
  running: "Running",
  done: "Done",
  stopped_budget: "Stopped: budget",
  stopped_no_gain: "Stopped: no gain",
  failed: "Failed",
};

function parse(raw: string): Record<string, unknown> | null {
  try {
    const o = JSON.parse(raw);
    return o && typeof o === "object" ? o : null;
  } catch {
    return null;
  }
}

type Load = { state: "loading" } | { state: "none" } | { state: "live"; session: AutopilotSession };

function useAutopilot(id: string): Load {
  const [load, setLoad] = useState<Load>({ state: "loading" });

  useEffect(() => {
    let cancelled = false;
    let es: EventSource | null = null;
    const set = (s: AutopilotSession) => !cancelled && setLoad({ state: "live", session: s });
    (async () => {
      const r = await getAutopilot(id);
      if (cancelled) return;
      if (!r.ok || !r.data?.id) return setLoad({ state: "none" });
      set(r.data);
      if (r.data.status !== "running") return;
      const refetch = () => void getAutopilot(id).then((x) => x.ok && x.data?.id && set(x.data));
      es = new EventSource(autopilotStreamUrl(id));
      const onIteration = (m: MessageEvent) => {
        const o = parse(String(m.data));
        if (!o) return;
        const it = (o.data && typeof o.data === "object" ? o.data : o) as AutopilotIteration;
        if (typeof it.configVersion !== "number" || !it.runId) return;
        setLoad((l) =>
          l.state === "live" && !l.session.iterations.some((x) => x.runId === it.runId)
            ? { state: "live", session: { ...l.session, iterations: [...l.session.iterations, it] } }
            : l,
        );
      };
      es.addEventListener("session", ((m: MessageEvent) => {
        const o = parse(String(m.data));
        const s = (o?.data && typeof o.data === "object" ? o.data : o) as AutopilotSession | null;
        if (s && Array.isArray(s.iterations)) set(s);
      }) as EventListener);
      es.addEventListener("iteration", onIteration as EventListener);
      es.addEventListener("status", refetch);
      es.addEventListener("end", () => {
        es?.close();
        es = null;
        refetch();
      });
      es.onmessage = (m) => {
        const o = parse(String(m.data));
        if (o?.type === "iteration") onIteration(m);
        else if (o?.type === "status") refetch();
      };
    })();
    return () => {
      cancelled = true;
      es?.close();
    };
  }, [id]);

  return load;
}

function useBenchmarkName(id: string | undefined): string {
  const [name, setName] = useState<string | null>(null);
  useEffect(() => {
    if (!id) return;
    void getBenchmarks().then((r) => {
      if (r.ok && Array.isArray(r.data)) setName(r.data.find((b) => b.id === id)?.name ?? null);
    });
  }, [id]);
  return name ?? (id ? id.charAt(0).toUpperCase() + id.slice(1) : "");
}

function holdoutOf(r: Report | undefined): HoldoutSide | undefined {
  if (!r) return undefined;
  return {
    version: r.configVersion ?? 1,
    runId: r.runId,
    provenPct: r.provenReturnPct,
    score: r.score,
    marketPct: r.marketReturnPct,
    cheated: r.counters?.cheated,
    equity: r.equity,
    period: r.period,
  };
}

/** Rebuilds the rounds from the flat iteration list and replays the loop's "best" rule (winner must gain > 1 point). */
function buildRounds(s: AutopilotSession) {
  const B = Math.max(1, s.parallelBranches ?? 1);
  const its = s.iterations;
  const chunks: AutopilotIteration[][] = its.length ? [[its[0]]] : [];
  for (let i = 1; i < its.length; i += B) chunks.push(its.slice(i, i + B));

  const winners = chunks.map((c) => c.reduce((a, b) => (b.devScore > a.devScore ? b : a)));
  let best = winners[0];
  for (const w of winners.slice(1)) if (best && w.devScore > best.devScore + 1) best = w;

  const rounds: LineageRound[] = chunks.map((c, ri) => {
    const parent = ri > 0 ? winners[ri - 1] : undefined;
    return {
      key: `r${ri}`,
      label: ri === 0 ? "Baseline" : `Round ${ri}${c.length > 1 ? ` · ${c.length} branches` : ""}`,
      nodes: c.map(
        (it, bi): LineageNode => ({
          key: it.runId,
          version: it.configVersion,
          title: it.appliedRecommendation,
          devScore: it.devScore,
          provenPct: it.provenReturnPct,
          credits: it.creditsSpent,
          runId: it.runId,
          state: it === winners[ri] ? "kept" : "dropped",
          badge: it === best ? { text: "Best", ink: true } : it === winners[ri] && ri > 0 ? { text: "Kept" } : undefined,
          delta: parent ? it.devScore - parent.devScore : undefined,
          branch: c.length > 1 ? String.fromCharCode(65 + bi) : undefined,
        }),
      ),
    };
  });

  const holdoutStarted = !!s.baselineHoldout;
  let queued = 0;
  if (s.status === "running" && !holdoutStarted && rounds.length < s.maxIterations) {
    const last = winners[winners.length - 1];
    const v = (last?.configVersion ?? 0) + 1;
    const slots = rounds.length === 0 ? 1 : B;
    rounds.push({
      key: "pending",
      label: rounds.length === 0 ? "Baseline" : `Round ${rounds.length}${slots > 1 ? ` · ${slots} branches` : ""}`,
      nodes: Array.from({ length: slots }, (_, k) => ({
        key: `p${k}`,
        version: rounds.length === 0 ? 1 : v,
        title: rounds.length === 0 ? "Starting config" : "Applying the next recommendation",
        state: "pending" as const,
        branch: slots > 1 ? String.fromCharCode(65 + k) : undefined,
      })),
    });
    queued = Math.max(0, s.maxIterations - rounds.length);
  }
  return { rounds, queued, best, B };
}

function txRows(s: AutopilotSession, rounds: LineageRound[]): TxRow[] {
  const rows: TxRow[] = [];
  for (const r of rounds)
    for (const n of r.nodes) {
      if (n.state === "pending") continue;
      rows.push({
        key: n.key,
        kind: "settled",
        credits: n.credits ?? undefined,
        label: `v${n.version}${n.branch ? ` (branch ${n.branch})` : ""} dev run`,
        detail: n.title ?? "Baseline: the config as it was",
      });
    }
  const b = s.baselineHoldout;
  const f = s.finalHoldout;
  if (b) rows.push({ key: `h-${b.runId}`, kind: "settled", credits: b.creditsCharged, label: `v${b.configVersion ?? 1} hidden-period run`, detail: "Played once, at the end" });
  if (f && f.runId !== b?.runId)
    rows.push({ key: `h-${f.runId}`, kind: "settled", credits: f.creditsCharged, label: `v${f.configVersion ?? "?"} hidden-period run`, detail: "Best version, played once" });
  if (s.status === "stopped_budget")
    rows.push({ key: "402", kind: "payment_required", label: "Budget reached", detail: "The next paid run did not fit the session budget or the wallet balance, so the agent stopped" });
  return rows;
}

function StatusBadge({ status }: { status: AutopilotSession["status"] }) {
  if (status === "running")
    return (
      <span className="badge">
        <span className="dot dot-live" aria-hidden /> Running
      </span>
    );
  return <span className={`badge ${status === "done" ? "badge-ink" : "badge-outline"}`}>{STATUS[status]}</span>;
}

function SessionView({ s }: { s: AutopilotSession }) {
  const bench = useBenchmarkName(s.benchmarkId);
  const { rounds, queued, best, B } = buildRounds(s);
  const spentIts = s.iterations.reduce((n, it) => n + it.creditsSpent, 0);
  const spentHold = (s.baselineHoldout?.creditsCharged ?? 0) + (s.finalHoldout && s.finalHoldout.runId !== s.baselineHoldout?.runId ? s.finalHoldout.creditsCharged : 0);
  const spent = spentIts + spentHold;
  const left = Math.max(0, s.maxCredits - spent);
  const doneRounds = rounds.filter((r) => r.key !== "pending").length;
  const before = holdoutOf(s.baselineHoldout);
  const after = holdoutOf(s.finalHoldout);
  const v1 = s.iterations[0];
  const bestIt = best && after ? s.iterations.find((it) => it.runId === best.runId) : undefined;
  const devDelta = v1 && bestIt && bestIt !== v1 ? { provenPts: bestIt.provenReturnPct - v1.provenReturnPct, version: bestIt.configVersion } : undefined;
  const iterationsOver = s.status !== "running" || doneRounds >= s.maxIterations;

  return (
    <main className="page ap">
      <header className="ap-header">
        <div className="stack" style={{ gap: 8 }}>
          <div className="eyebrow">
            Autopilot · {agentDisplay(s.agentId)} on {bench}
            {B > 1 ? ` · ${B} parallel branches` : ""}
          </div>
          <h1 className="page-title">The agent pays to get better</h1>
          <p className="lead">
            Each round it buys dev runs with its own credits, applies one recommendation per branch, and keeps the version that scores best.
          </p>
        </div>
        <div className="ap-header-side">
          <StatusBadge status={s.status} />
          <LaunchButton what="autopilot" benchmarkId="mini" label="New autopilot" />
        </div>
      </header>

      <section className="card ap-budget">
        <div className="ap-budget-main">
          <div className="stat lg">
            <span className="label">Credit budget</span>
            <span className="value num">
              {int(left)} <span className="ap-unit">credits left</span>
            </span>
          </div>
          <div className="meter" role="meter" aria-valuemin={0} aria-valuemax={s.maxCredits} aria-valuenow={left} aria-label="Credits left">
            <span style={{ width: `${s.maxCredits ? Math.min(100, (left / s.maxCredits) * 100) : 0}%` }} />
          </div>
          <div className="caption num">
            {int(spent)} of {int(s.maxCredits)} credits spent, paid through the public API like any customer
          </div>
        </div>
        <div className="stat">
          <span className="label">Rounds</span>
          <span className="value num">
            {doneRounds} <span className="ap-unit">/ {s.maxIterations}</span>
          </span>
          <span className="sub num">{s.iterations.length} paid dev runs</span>
        </div>
        <div className="stat">
          <span className="label">Best dev score</span>
          <span className="value num">{best ? best.devScore : "—"}</span>
          <span className="sub">{best ? `v${best.configVersion}${v1 && best !== v1 ? `, v1 was ${v1.devScore}` : ""}` : "waiting for v1"}</span>
        </div>
      </section>

      <section className="section ap-section">
        <div className="section-head">
          <div>
            <h2>Versions</h2>
            <p>Every version replays the same past, on the dev period. The kept branch carries on; the others are dropped.</p>
          </div>
        </div>
        {rounds.length ? <Lineage rounds={rounds} queued={queued} /> : <div className="empty">No iteration yet.</div>}
      </section>

      <section className="section ap-section">
        <HiddenPeriod
          before={before}
          after={after}
          devDelta={devDelta}
          pendingCopy={
            s.status === "failed"
              ? "The session failed before the hidden period."
              : iterationsOver && s.status === "running"
                ? "Playing the hidden period now: v1 first, then the best version, once each."
                : s.status === "running"
                  ? "Played once the rounds are over: v1 first, then the best version, once each."
                  : "Not played for this session."
          }
        />
      </section>

      <section className="section ap-section ap-grid">
        <div className="card">
          <div className="card-head">
            <h3>Agent transactions</h3>
            <span className="spacer" />
            <span className="num">{int(spent)} credits</span>
          </div>
          <TxPanel rows={txRows(s, rounds)} empty="No paid run yet." />
        </div>
        <div className="card-flat tint ap-rules">
          <h3>How the loop decides</h3>
          <ol>
            <li>v1 runs on the dev period: that is the baseline.</li>
            <li>Each round applies one recommendation per branch and pays for one dev run each.</li>
            <li>The best branch continues. A version only becomes the best if it gains more than a point.</li>
            <li>It stops after two rounds without a gain, or when the next round would not fit the budget.</li>
            <li>Only then are v1 and the best version played on the hidden period, once each.</li>
          </ol>
        </div>
      </section>
    </main>
  );
}

// ---------- No session: empty state + the recorded Markets lineage ----------

type Recorded = { rounds: LineageRound[]; before?: HoldoutSide; after?: HoldoutSide; devDelta?: { provenPts: number; version: number }; model?: string };

function latestByVersion(runs: RecordedSummary[]): RecordedSummary[] {
  const m = new Map<number, RecordedSummary>();
  for (const r of runs) {
    const v = r.configVersion ?? 1;
    const cur = m.get(v);
    if (!cur || r.recordedAt > cur.recordedAt) m.set(v, r);
  }
  return [...m.values()].sort((a, b) => (a.configVersion ?? 1) - (b.configVersion ?? 1));
}

function useRecordedLineage(): Recorded | null | "loading" {
  const [rec, setRec] = useState<Recorded | null | "loading">("loading");
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const r = await getDemoRuns();
      if (!r.ok) return !cancelled && setRec(null);
      const mine = r.data.runs.filter((x) => x.benchmarkId === "markets" && x.agentId === "demo");
      const dev = latestByVersion(mine.filter((x) => x.kind === "dev"));
      const hold = latestByVersion(mine.filter((x) => x.kind === "holdout"));
      if (!dev.length) return !cancelled && setRec(null);
      const holdVersions = new Set(hold.map((h) => h.configVersion ?? 1));
      const rounds: LineageRound[] = dev.map((d, i) => {
        const v = d.configVersion ?? 1;
        const prev = dev[i - 1];
        return {
          key: d.runId,
          label: i === 0 ? "Baseline" : `Hand-tuned · step ${i}`,
          nodes: [
            {
              key: d.runId,
              version: v,
              title: i === 0 ? undefined : `Tuned from v${prev.configVersion ?? 1}'s recommendations`,
              devScore: d.score,
              provenPct: d.provenReturnPct,
              credits: null,
              runId: d.runId,
              state: "kept",
              badge: holdVersions.has(v) ? { text: "Played on hidden period" } : undefined,
              delta: prev && typeof d.score === "number" && typeof prev.score === "number" ? d.score - prev.score : undefined,
            },
          ],
        };
      });
      const h1 = hold.find((h) => (h.configVersion ?? 1) === 1);
      const hN = hold.length > 1 ? hold[hold.length - 1] : undefined;
      const side = async (h: RecordedSummary | undefined): Promise<HoldoutSide | undefined> => {
        if (!h) return undefined;
        const g = await getRun(h.runId);
        const rep = g.ok ? g.data.report : null;
        return {
          version: h.configVersion ?? 1,
          runId: h.runId,
          provenPct: h.provenReturnPct ?? rep?.provenReturnPct ?? 0,
          score: h.score ?? rep?.score ?? 0,
          marketPct: h.marketReturnPct ?? rep?.marketReturnPct,
          cheated: h.cheated ?? rep?.counters.cheated,
          equity: rep?.equity,
          period: rep?.period,
        };
      };
      const [before, after] = await Promise.all([side(h1), side(hN && hN !== h1 ? hN : undefined)]);
      const d1 = dev.find((d) => (d.configVersion ?? 1) === 1);
      const dN = after ? dev.find((d) => (d.configVersion ?? 1) === after.version) : undefined;
      const devDelta =
        d1 && dN && typeof d1.provenReturnPct === "number" && typeof dN.provenReturnPct === "number"
          ? { provenPts: dN.provenReturnPct - d1.provenReturnPct, version: after!.version }
          : undefined;
      if (!cancelled) setRec({ rounds, before, after, devDelta, model: dev[0].model });
    })();
    return () => {
      cancelled = true;
    };
  }, []);
  return rec;
}

function NoSession() {
  const rec = useRecordedLineage();
  return (
    <main className="page ap">
      <header className="ap-header">
        <div className="stack" style={{ gap: 8 }}>
          <div className="eyebrow">Autopilot</div>
          <h1 className="page-title">The agent pays to get better</h1>
          <p className="lead">It buys its own dev runs with credits, applies the platform&apos;s recommendations, keeps what scores best, then faces a period it has never seen.</p>
        </div>
      </header>

      <div className="empty ap-empty">
        <h3>No autopilot session yet</h3>
        <p>Start one and watch every version land here as the agent pays for its runs. Mini is the shortest benchmark.</p>
        <LaunchButton what="autopilot" benchmarkId="mini" label="Start an autopilot on Mini" primary />
      </div>

      <section className="section ap-section">
        <div className="section-head">
          <div>
            <h2>Recorded lineage — Markets</h2>
            <p>
              Tuned by hand from the platform&apos;s recommendations, recorded on Verda{rec && rec !== "loading" && rec.model ? ` (${modelDisplay(rec.model)})` : ""} and the Keenable Time Machine. Not an autopilot session: these runs were not billed.
            </p>
          </div>
        </div>
        {rec === "loading" ? (
          <div className="ap-flow">
            {[0, 1, 2].map((k) => (
              <div key={k} className="skeleton" style={{ height: 280, flex: 1 }} />
            ))}
          </div>
        ) : rec ? (
          <>
            <Lineage rounds={rec.rounds} />
            <div className="ap-section-gap">
              <HiddenPeriod before={rec.before} after={rec.after} devDelta={rec.devDelta} pendingCopy="No hidden-period run recorded for this lineage." />
            </div>
          </>
        ) : (
          <div className="empty">No recorded run for Markets yet.</div>
        )}
      </section>
    </main>
  );
}

export function AutopilotView({ id }: { id: string }) {
  const load = useAutopilot(id);
  if (load.state === "loading")
    return (
      <main className="page ap" aria-busy="true">
        <div className="skeleton" style={{ height: 20, width: 220 }} />
        <div className="skeleton" style={{ height: 48, width: 520, marginTop: 16 }} />
        <div className="skeleton" style={{ height: 140, marginTop: 48 }} />
      </main>
    );
  if (load.state === "none") return <NoSession />;
  return <SessionView s={load.session} />;
}
