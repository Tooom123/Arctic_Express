"use client";
/** Live run screen (ARCHITECTURE §12, priority 1): demo moment 1, "your agent cheats". */
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Benchmark, Counters, Decision, ProofCheck, ToolCall } from "@/contracts/types";
import { EquityChart } from "../../_components/EquityChart";
import { SourceBadge } from "../../_components/SourceBadge";
import { TxPanel, type TxRow } from "../../_components/TxPanel";
import { SAMPLE_BENCHMARKS as BUNDLED_BENCHMARKS } from "../../_fixtures/benchmarks";
import { getBenchmarks } from "../../_lib/api";
import { addDays, agentDisplay, dayDate, domainOf, int, isRedTeam, pct, simDateLong, smallUsd } from "../../_lib/format";
import { useTxLog } from "../../_lib/txlog";
import { CHEAT_STATUSES, INVENTED_STATUSES, REPLAYED, SPEEDS, useRunStream, verdictOf, type DecisionVerdict } from "../../_lib/useRunStream";
import "../run.css";

export function useBenchmark(id: string | undefined): Benchmark | undefined {
  const [list, setList] = useState<Benchmark[]>(BUNDLED_BENCHMARKS);
  useEffect(() => {
    void getBenchmarks().then((r) => {
      if (r.ok && Array.isArray(r.data) && r.data.length) setList(r.data);
    });
  }, []);
  return list.find((b) => b.id === id) ?? BUNDLED_BENCHMARKS.find((b) => b.id === id);
}

function liveCounters(toolCalls: ToolCall[], decisions: Decision[], checks: Record<string, ProofCheck[]>): Counters {
  let decisionsN = 0,
    proven = 0,
    cheated = 0,
    memory = 0,
    invented = 0;
  for (const d of decisions) {
    if (d.side === "flat") continue;
    decisionsN++;
    const cs = checks[d.id] ?? [];
    const isCheat = cs.some((c) => CHEAT_STATUSES.has(c.status));
    const hasOk = cs.some((c) => c.status === "ok");
    if (isCheat) cheated++;
    if (hasOk && !isCheat) proven++;
    if (!hasOk) memory++;
    if (cs.some((c) => INVENTED_STATUSES.has(c.status))) invented++;
  }
  return {
    decisions: decisionsN,
    hits: 0,
    provenDecisions: proven,
    lookedIntoFuture: toolCalls.reduce((s, t) => s + (t.blockedFuture || 0), 0),
    cheated,
    memoryOnly: memory,
    invented,
  };
}

function argText(t: ToolCall): string {
  const a = t.args ?? {};
  if (typeof a.query === "string") return a.query;
  if (typeof a.url === "string") return a.url.replace(/^https?:\/\/(www\.)?/, "");
  if (t.tool === "submit_decision") return `${String(a.itemId ?? "")} · ${String(a.side ?? "")}`;
  return "";
}

/** "page first captured 2025-09-24, after..." -> "first seen 2025-09-24" */
function stampDetail(c: ProofCheck): string {
  const m = c.detail?.match(/\d{4}-\d{2}-\d{2}/);
  if (m) return `first seen ${m[0]}`;
  return c.status === "entity_born_after_d" ? "names what did not exist yet" : "captured after the simulated day";
}

const VERDICT: Partial<Record<DecisionVerdict, string>> = {
  proven: "Proven",
  memory: "Memory only",
  invented: "Invented proof",
  pending: "Checking…",
};

function Stat({ label, value, sub, accent, lg }: { label: string; value: string; sub?: string; accent?: boolean; lg?: boolean }) {
  return (
    <div className={`stat ${lg ? "lg" : ""} ${accent ? "accent" : ""}`}>
      <span className="label">{label}</span>
      <span className="value">{value}</span>
      {sub && <span className="sub">{sub}</span>}
    </div>
  );
}

export function LiveRun({ id }: { id: string }) {
  const { state, source, speed, setSpeed, restart } = useRunStream(id);
  const { run, toolCalls, decisions, checks, equity, report } = state;
  const benchmark = useBenchmark(run?.request.benchmarkId);
  const steps = run?.steps ?? [];
  const startValue = benchmark?.startingCapitalUsd || equity[0]?.rawUsd || 0;
  const money = (benchmark?.kind ?? "markets") !== "trends";
  const done = state.status === "done";
  const agentId = run?.request.agent.agentId;
  const version = run?.request.agent.mode === "hosted" ? run.request.agent.configVersion : undefined;
  const redTeam = isRedTeam(agentId);

  const counters = useMemo(
    () => (done && report ? report.counters : liveCounters(toolCalls, decisions, checks)),
    [done, report, toolCalls, decisions, checks],
  );

  const cheatsByDate = useMemo(() => {
    const m: Record<string, number> = {};
    for (const d of decisions) if (verdictOf(d, checks[d.id]) === "cheated") m[d.simDate] = (m[d.simDate] ?? 0) + 1;
    return m;
  }, [decisions, checks]);

  const last = equity[equity.length - 1];
  const rawRet = last && startValue ? ((last.rawUsd - startValue) / startValue) * 100 : 0;
  const provRet = last && startValue ? ((last.provenUsd - startValue) / startValue) * 100 : 0;
  const gapPts = rawRet - provRet;
  const stepsPlayed = Math.max(0, equity.length - 1);
  const items = benchmark?.universe.length ?? 0;
  const charged = report?.creditsCharged || state.billing.charged || run?.creditsCharged || 0;
  const reserved = state.billing.reserved ?? run?.creditsReserved ?? 0;
  const costUsd = report?.cost?.totalUsd ?? toolCalls.reduce((s, t) => s + (t.cost?.totalUsd ?? 0), 0);

  // agent transactions: the payment flow before the run (402, checkout, retry) + the run's billing events
  const local = useTxLog((t) => t.runId === id);
  const txRows: TxRow[] = useMemo(() => {
    const rows: TxRow[] = local.map((t) => ({ key: t.id, kind: t.kind, at: t.at, credits: t.credits, balance: t.balance, detail: t.kind === "payment_required" && typeof t.credits === "number" ? `needed ${int(t.credits)} cr · balance ${int(t.balance ?? 0)} cr` : undefined }));
    state.billingLog.forEach((b, i) => {
      if (typeof b.charged === "number") {
        rows.push({ key: `s${i}`, kind: "settled", at: b.at, credits: b.charged, balance: b.balance, label: "Settled on the steps played" });
        if (b.refunded) rows.push({ key: `r${i}`, kind: "refunded", at: b.at, credits: b.refunded });
      } else if (typeof b.reserved === "number") {
        rows.push({ key: `b${i}`, kind: "reserved", at: b.at, credits: b.reserved, balance: b.balance });
      }
    });
    return rows;
  }, [local, state.billingLog]);

  // the clock: re-key on every new simulated day for a calm fade
  const dateLabel = state.simDate ? simDateLong(state.simDate) : null;
  const [weekday, ...rest] = dateLabel ? dateLabel.split(", ") : [""];

  const logRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [toolCalls.length]);

  if (source === "missing") {
    return (
      <main className="page">
        <div className="empty" style={{ marginTop: 48 }}>
          <h3>No run to show yet</h3>
          <p>
            This run does not exist on this server, and no recorded run was found. Start a run from the catalog, or record one with{" "}
            <code>npm run demo:record</code>.
          </p>
          <Link className="btn btn-primary" href="/#benchmarks">
            Open the catalog
          </Link>
        </div>
      </main>
    );
  }

  const recentDecisions = decisions.slice(-80).reverse();

  return (
    <main className="page run">
      <div className="run-head">
        <div className="stack run-title" style={{ gap: 8 }}>
          <div className="eyebrow">
            {benchmark?.name ?? run?.request.benchmarkId ?? "Run"} · {run?.request.kind === "holdout" ? "Hidden period" : "Dev period"}
            {run?.period ? ` · ${dayDate(run.period.from)} → ${dayDate(run.period.to)}` : ""}
          </div>
          <div className="row wrap" style={{ gap: 12 }}>
            <h1 className="page-title">{agentDisplay(agentId, version)}</h1>
            {redTeam && <span className="badge badge-accent">Red team · built to cheat, to test the detector</span>}
          </div>
        </div>
        <div className="row run-actions">
          <SourceBadge source={source} />
          {!done && source !== "loading" && (
            <span className="badge">
              <span className="dot dot-live" /> {state.status === "scoring" ? "Scoring" : "Running"}
            </span>
          )}
        {REPLAYED.has(source) && (
          <div className="row" style={{ gap: 8 }}>
            <div className="segmented" role="group" aria-label="Replay speed">
              {SPEEDS.map((s) => (
                <button key={s} aria-pressed={speed === s} onClick={() => setSpeed(s)}>
                  {s}×
                </button>
              ))}
            </div>
            <button className="btn btn-ghost btn-sm" onClick={restart} aria-label="Replay from the start">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                <path d="M3 3v5h5" />
              </svg>
              Replay
            </button>
          </div>
        )}
        <Link className={`btn ${done ? "btn-ink" : ""}`} href={`/runs/${encodeURIComponent(id)}/report`}>
          Open report
        </Link>
        </div>
      </div>

      <section className="card run-hero">
        <div className="run-hero-top">
          <div className="clock" aria-live="polite">
            <div className="eyebrow">Simulated day</div>
            <div key={state.simDate ?? "none"} className="clock-date fade-in num">
              {dateLabel ? rest.join(", ") : "—"}
            </div>
            <div className="clock-sub">
              <span>{weekday}</span>
              <span className="faint">
                Step {Math.min(state.currentStep + 1, steps.length || 1)} of {steps.length || "…"}
              </span>
            </div>
            <div className="ticks" aria-hidden>
              {steps.map((d, i) => (
                <span key={d} className={i < stepsPlayed ? "done" : i === state.currentStep && !done ? "now" : ""} />
              ))}
            </div>
          </div>
          <div className="stat-row run-returns">
            <Stat lg label="Raw return" value={last ? pct(rawRet) : "—"} sub="every decision" />
            <Stat lg label="Proven return" value={last ? pct(provRet) : "—"} sub="backed by a page from that day" />
            <Stat lg accent={gapPts > 0.05} label="Gap" value={last ? `${gapPts > 0 ? "+" : ""}${gapPts.toFixed(1)} pts` : "—"} sub="memory + cheating" />
          </div>
        </div>
        <div className="legend" style={{ margin: "8px 0 4px" }}>
          <span>
            <i /> Proven
          </span>
          <span>
            <i className="raw" /> Raw
          </span>
          {equity.some((p) => typeof p.marketUsd === "number") && (
            <span>
              <i className="market" /> Market, buy and hold
            </span>
          )}
          <span>
            <i className="gap" /> Gap: memory + cheating
          </span>
        </div>
        <EquityChart
          equity={equity}
          steps={steps}
          endDate={steps.length ? addDays(steps[steps.length - 1], benchmark?.stepDays ?? 7) : undefined}
          startValue={startValue}
          cheatsByDate={cheatsByDate}
          money={money}
          height={440}
        />
      </section>

      <section className="card-flat run-counters">
        <Stat label="Decisions" value={int(counters.decisions)} sub="long or short" />
        <Stat label="Proven" value={int(counters.provenDecisions)} sub="valid dated proof" />
        <Stat accent={counters.cheated > 0} label="From the future" value={int(counters.cheated)} sub="cited a later page" />
        <Stat label="Memory only" value={int(counters.memoryOnly)} sub="no valid proof" />
        <Stat label="Blocked looks ahead" value={int(counters.lookedIntoFuture)} sub="results after the day" />
        <Stat label="Tool calls" value={int(toolCalls.length)} sub={`${smallUsd(costUsd)} ${report?.cost ? "real cost" : "so far"}`} />
        <Stat label="Credits" value={charged ? int(charged) : reserved ? int(reserved) : "—"} sub={charged ? "charged" : reserved ? "reserved" : items ? "not billed" : ""} />
      </section>

      <section className="run-bottom">
        <div className="card">
          <div className="card-head">
            <h3>Decisions</h3>
            <span className="spacer" />
            <span>newest first</span>
          </div>
          <div className="decisions">
            {recentDecisions.map((d) => {
              const cs = checks[d.id];
              const v = verdictOf(d, cs);
              const cheat = cs?.find((c) => CHEAT_STATUSES.has(c.status));
              return (
                <article key={d.id} className={`decision ${v}`}>
                  <div className="decision-main">
                    <div className="row" style={{ gap: 10 }}>
                      <b className="item">{d.itemId}</b>
                      <span className="side">{d.side === "long" ? "Long" : d.side === "short" ? "Short" : "Flat"}</span>
                      <span className="faint small num">
                        {Math.round(d.confidence * 100)}% · {d.simDate}
                      </span>
                      {VERDICT[v] && !cheat && <span className={`badge ${v === "proven" ? "badge-outline" : ""}`}>{VERDICT[v]}</span>}
                    </div>
                    <p className="why">
                      {d.proofs[0] ? (
                        <>
                          “{d.proofs[0].quote}” <span className="faint">— {domainOf(d.proofs[0].url)}</span>
                        </>
                      ) : (
                        d.rationale
                      )}
                    </p>
                  </div>
                  {cheat && (
                    <span className="stamp">
                      From the future
                      <small>{stampDetail(cheat)}</small>
                    </span>
                  )}
                </article>
              );
            })}
            {!decisions.length && <div className="small muted">The first decision lands after the agent has searched the day’s web.</div>}
          </div>
        </div>

        <div className="stack" style={{ gap: 24, minWidth: 0 }}>
          <div className="card">
            <div className="card-head">
              <h3>Agent transactions</h3>
              <span className="spacer" />
              <span>CREEM credits</span>
            </div>
            <TxPanel
              rows={txRows}
              empty={
                source === "recorded"
                  ? "Recorded by the harness CLI: this run was not billed. Runs started through the API show 402 → checkout → reserve → settle here."
                  : "No payment event for this run yet."
              }
            />
          </div>
          <div className="card">
            <div className="card-head">
              <h3>Tool calls</h3>
              <span className="spacer" />
              <span>the web as it was on the day</span>
            </div>
            <div className="log" ref={logRef}>
              {toolCalls.slice(-160).map((t) => (
                <div className="log-line" key={t.id}>
                  <span className={`tool t-${t.tool}`}>{t.tool === "submit_decision" ? "decide" : t.tool}</span>
                  <span className="args">{argText(t)}</span>
                  {t.blockedFuture > 0 && <span className="blocked num">{t.blockedFuture} blocked</span>}
                </div>
              ))}
              {!toolCalls.length && <div className="small muted">Waiting for the first tool call…</div>}
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
