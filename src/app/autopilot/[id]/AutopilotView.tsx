"use client";
/** Autopilot screen (ARCHITECTURE §10, §12 priority 2): the agent pays to improve itself. */
import Link from "next/link";
import { useEffect, useState } from "react";
import type { AutopilotIteration, AutopilotSession, Report } from "@/contracts/types";
import { MiniLines } from "../../_components/EquityChart";
import { LaunchButton } from "../../_components/LaunchButton";
import { SourceBadge } from "../../_components/SourceBadge";
import { SAMPLE_CONFIG_PATCHES, sampleAutopilot } from "../../_fixtures/autopilot";
import { SAMPLE_BENCHMARKS } from "../../_fixtures/benchmarks";
import { autopilotStreamUrl, getAutopilot } from "../../_lib/api";
import { int, pct } from "../../_lib/format";
import type { DataSource } from "../../_lib/useRunStream";

const STATUS_LABEL: Record<AutopilotSession["status"], string> = {
  running: "RUNNING",
  done: "DONE",
  stopped_budget: "STOPPED: BUDGET",
  stopped_no_gain: "STOPPED: NO GAIN",
  failed: "FAILED",
};

function parse(raw: string): Record<string, unknown> | null {
  try {
    const o = JSON.parse(raw);
    return o && typeof o === "object" ? o : null;
  } catch {
    return null;
  }
}

function useAutopilot(id: string) {
  const [source, setSource] = useState<DataSource>("loading");
  const [session, setSession] = useState<AutopilotSession | null>(null);
  const [revealed, setRevealed] = useState(0); // sample replay: iterations shown so far (+1 = holdouts)
  const [replayKey, setReplayKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    let es: EventSource | null = null;
    let timer: ReturnType<typeof setInterval> | null = null;
    (async () => {
      const r = await getAutopilot(id);
      if (cancelled) return;
      if (!r.ok || !r.data?.id) {
        const s = sampleAutopilot(id);
        setSession(s);
        setSource("sample");
        setRevealed(0);
        let n = 0;
        timer = setInterval(() => {
          n++;
          setRevealed(n);
          if (n > s.iterations.length && timer) clearInterval(timer);
        }, 2200);
        return;
      }
      setSession(r.data);
      setSource("live");
      setRevealed(Number.MAX_SAFE_INTEGER);
      if (r.data.status !== "running") return;
      es = new EventSource(autopilotStreamUrl(id));
      const onIteration = (m: MessageEvent) => {
        const o = parse(String(m.data));
        if (!o) return;
        const it = (o.data && typeof o.data === "object" ? o.data : o) as AutopilotIteration;
        if (typeof it.configVersion !== "number") return;
        setSession((s) =>
          s
            ? {
                ...s,
                iterations: [...s.iterations.filter((x) => x.runId !== it.runId), it],
              }
            : s,
        );
      };
      const onStatus = () => {
        void getAutopilot(id).then((x) => {
          if (!cancelled && x.ok) setSession(x.data);
        });
      };
      es.addEventListener("session", ((m: MessageEvent) => {
        const o = parse(String(m.data));
        const sess = (o?.data && typeof o.data === "object" ? o.data : o) as AutopilotSession | null;
        if (sess && Array.isArray(sess.iterations)) setSession(sess);
      }) as EventListener);
      es.addEventListener("end", () => {
        es?.close();
        es = null;
        onStatus();
      });
      es.addEventListener("iteration", onIteration as EventListener);
      es.addEventListener("status", onStatus);
      es.onmessage = (m) => {
        const o = parse(String(m.data));
        if (o?.type === "iteration") onIteration(m);
        else if (o?.type === "status") onStatus();
      };
    })();
    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
      es?.close();
    };
  }, [id, replayKey]);

  return { source, session, revealed, restart: () => setReplayKey((k) => k + 1) };
}

function HoldoutCard({ title, report, highlight }: { title: string; report?: Report; highlight?: boolean }) {
  return (
    <div className={`card fade-in ${highlight ? "iter best" : ""}`}>
      <div className="card-title">{title}</div>
      {report ? (
        <>
          <div className="row" style={{ alignItems: "baseline", gap: 18 }}>
            <div>
              <div className="eyebrow">Proven return</div>
              <div className={`huge num ${highlight ? "proven" : ""}`}>{pct(report.provenReturnPct)}</div>
            </div>
          </div>
          <div className="row wrap" style={{ marginTop: 14, gap: 22 }}>
            <div>
              <div className="eyebrow">Score</div>
              <div className="big num">{report.score}</div>
            </div>
            <div>
              <div className="eyebrow">Raw</div>
              <div className="num" style={{ fontSize: 26, fontWeight: 800, color: "var(--raw)" }}>
                {pct(report.rawReturnPct)}
              </div>
            </div>
            <div>
              <div className="eyebrow">Cheated</div>
              <div className="num future" style={{ fontSize: 26, fontWeight: 800 }}>
                {report.counters.cheated}
              </div>
            </div>
            <div>
              <div className="eyebrow">Penalty</div>
              <div className="num" style={{ fontSize: 26, fontWeight: 800 }}>
                −{report.attemptPenalty}
              </div>
            </div>
          </div>
          <div className="muted" style={{ fontSize: 13, marginTop: 10 }}>
            v{report.configVersion} · {report.period.from} → {report.period.to} ·{" "}
            <Link href={`/runs/${encodeURIComponent(report.runId)}/report`} className="proven">
              report →
            </Link>
          </div>
        </>
      ) : (
        <div className="muted">Runs once, at the end of the session.</div>
      )}
    </div>
  );
}

export function AutopilotView({ id }: { id: string }) {
  const { source, session, revealed, restart } = useAutopilot(id);
  if (!session) {
    return (
      <main className="page">
        <span className="pill">Loading autopilot…</span>
      </main>
    );
  }
  const its = session.iterations.slice(0, revealed);
  const replaying = source === "sample" && revealed <= session.iterations.length;
  const status: AutopilotSession["status"] = replaying ? "running" : session.status;
  const spent = its.reduce((s, x) => s + x.creditsSpent, 0);
  const left = Math.max(0, session.maxCredits - spent);
  const best = its.length ? its.reduce((a, b) => (b.devScore > a.devScore ? b : a)) : null;
  const showHoldouts = !replaying && (session.baselineHoldout || session.finalHoldout);
  const benchmark = SAMPLE_BENCHMARKS.find((b) => b.id === session.benchmarkId);
  const start = benchmark?.startingCapitalUsd || session.baselineHoldout?.equity[0]?.provenUsd || 100000;
  const maxScore = Math.max(100, ...its.map((x) => x.devScore));
  const pendingSlots =
    status !== "running"
      ? 0
      : source === "sample"
        ? session.iterations.length - its.length
        : Math.max(0, session.maxIterations - its.length);
  const b = session.baselineHoldout;
  const f = session.finalHoldout;

  return (
    <main className="page">
      <div className="run-head">
        <div>
          <div className="eyebrow">
            Autopilot · {session.agentId} on {benchmark?.name ?? session.benchmarkId}
            {session.parallelBranches && session.parallelBranches > 1 ? ` · ${session.parallelBranches} parallel branches` : ""}
          </div>
          <h1>
            The agent pays to get better <span className="faint mono">#{session.id}</span>
          </h1>
        </div>
        <div className="spacer" />
        <SourceBadge source={source} what="this autopilot session" />
        <span className={`pill ${status === "running" ? "amber" : status === "failed" ? "red" : "live"}`}>
          {status === "running" && <span className="dot pulse" />}
          {STATUS_LABEL[status]}
        </span>
        {source === "sample" && (
          <button className="btn small" onClick={restart}>
            Replay
          </button>
        )}
        <LaunchButton what="autopilot" benchmarkId="mini" label="New autopilot on Mini" />

      </div>

      <section className="grid" style={{ gridTemplateColumns: "minmax(0,1.4fr) minmax(0,1fr) minmax(0,1fr)", marginBottom: 18 }}>
        <div className="card">
          <div className="card-title">
            Credit budget <span className="faint">paid through the public API, like any customer</span>
          </div>
          <div className="row" style={{ alignItems: "baseline" }}>
            <div className="big num">{int(left)}</div>
            <div className="muted">/ {int(session.maxCredits)} credits left</div>
            <span className="spacer" />
            <div className="num warn" style={{ fontWeight: 800, fontSize: 20 }}>
              −{int(spent)}
            </div>
          </div>
          <div className="drain" style={{ marginTop: 12 }}>
            <span style={{ width: `${session.maxCredits ? (spent / session.maxCredits) * 100 : 0}%` }} />
          </div>
        </div>
        <div className="card">
          <div className="card-title">Iterations</div>
          <div className="big num">
            {its.length} <span className="muted" style={{ fontSize: 22 }}>/ {session.maxIterations}</span>
          </div>
        </div>
        <div className="card">
          <div className="card-title">Best dev score</div>
          <div className="big num proven">{best ? best.devScore : "—"}</div>
          <div className="muted">{best ? `v${best.configVersion}` : "waiting for v1"}</div>
        </div>
      </section>

      <section className="iters" style={{ marginBottom: 18 }}>
        {its.map((it, i) => {
          const next = its[i + 1];
          return (
            <div key={it.runId} className={`card iter ${best?.runId === it.runId ? "best" : ""}`}>
              <div className="row">
                <span className="mono" style={{ fontSize: 26, fontWeight: 850 }}>
                  v{it.configVersion}
                </span>
                <span className="spacer" />
                {best?.runId === it.runId && <span className="pill live">BEST</span>}
                <span className="pill amber num">−{int(it.creditsSpent)} cr</span>
              </div>
              <div className="row" style={{ marginTop: 12, alignItems: "flex-end" }}>
                <div>
                  <div className="eyebrow">Dev score</div>
                  <div className="big num">{it.devScore}</div>
                </div>
                <span className="spacer" />
                <div style={{ textAlign: "right" }}>
                  <div className="eyebrow">Proven return</div>
                  <div className="num proven" style={{ fontSize: 24, fontWeight: 800 }}>
                    {pct(it.provenReturnPct)}
                  </div>
                </div>
              </div>
              <div className="bar" style={{ marginTop: 10 }}>
                <span style={{ width: `${(it.devScore / maxScore) * 100}%` }} />
              </div>
              {it.appliedRecommendation ? (
                <div className="patch">
                  <div style={{ color: "var(--text)", fontWeight: 700, fontFamily: "var(--sans)" }}>
                    → applies “{it.appliedRecommendation}”{next ? ` → v${next.configVersion}` : ""}
                  </div>
                  {SAMPLE_CONFIG_PATCHES[it.appliedRecommendation] && source === "sample" && (
                    <div>{SAMPLE_CONFIG_PATCHES[it.appliedRecommendation]}</div>
                  )}
                </div>
              ) : (
                <div className="patch">no further patch</div>
              )}
              <div style={{ marginTop: 10, fontSize: 13 }}>
                <Link className="muted" href={`/runs/${encodeURIComponent(it.runId)}/report`}>
                  run {it.runId} →
                </Link>
              </div>
            </div>
          );
        })}
        {Array.from({ length: pendingSlots }, (_, i) => (
          <div key={`p${i}`} className="card iter pending">
            <div className="mono" style={{ fontSize: 26, fontWeight: 850 }}>
              v{its.length + i + 1}
            </div>
            <div className="muted" style={{ marginTop: 12 }}>
              {i === 0 ? (
                <>
                  <span className="dot pulse" style={{ display: "inline-block", marginRight: 8 }} />
                  replaying the past with the new config…
                </>
              ) : (
                "queued"
              )}
            </div>
          </div>
        ))}
      </section>

      <section className="card" style={{ marginBottom: 18 }}>
        <div className="card-title">
          Hidden period: one single pass each <span className="faint">never seen during the dev iterations</span>
        </div>
        {showHoldouts ? (
          <>
            {b && f && (
              <div className="row wrap" style={{ marginBottom: 16, gap: 18 }}>
                <div className="big num proven">
                  {pct(f.provenReturnPct - b.provenReturnPct)} <span className="muted" style={{ fontSize: 20 }}>proven return</span>
                </div>
                <div className="big num">
                  {f.score - b.score >= 0 ? "+" : ""}
                  {f.score - b.score} <span className="muted" style={{ fontSize: 20 }}>score points</span>
                </div>
                <span className="muted">v1 vs v{f.configVersion}, on a period neither version had ever seen.</span>
              </div>
            )}
            <div className="versus">
              <HoldoutCard title="v1 (before)" report={b} />
              <div className="vs">VS</div>
              <HoldoutCard title={`v${f?.configVersion ?? "best"} (after autopilot)`} report={f} highlight />
            </div>
            {b && f && (
              <div style={{ marginTop: 16 }}>
                <div className="chart-legend" style={{ marginBottom: 6 }}>
                  <span>
                    <i style={{ background: "var(--raw)" }} /> v1 proven
                  </span>
                  <span className="proven">
                    <i style={{ background: "var(--proven)" }} /> v{f.configVersion} proven
                  </span>
                </div>
                <MiniLines
                  startValue={start}
                  height={220}
                  series={[
                    {
                      label: "v1",
                      color: "var(--raw)",
                      dashed: true,
                      points: b.equity.map((p) => ({ simDate: p.simDate, value: p.provenUsd })),
                    },
                    {
                      label: "best",
                      color: "var(--proven)",
                      glow: true,
                      points: f.equity.map((p) => ({ simDate: p.simDate, value: p.provenUsd })),
                    },
                  ]}
                />
              </div>
            )}
          </>
        ) : (
          <div className="muted">
            {status === "running"
              ? "Runs once the iterations are over: v1 first, then the best version."
              : "No holdout run for this session."}
          </div>
        )}
      </section>
    </main>
  );
}
