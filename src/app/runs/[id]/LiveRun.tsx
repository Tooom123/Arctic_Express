"use client";
/** Live run screen (ARCHITECTURE §12, priority 1). */
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Benchmark, Counters, Decision, ProofCheck, ToolCall } from "@/contracts/types";
import { EquityChart } from "../../_components/EquityChart";
import { SourceBadge } from "../../_components/SourceBadge";
import { SAMPLE_BENCHMARKS } from "../../_fixtures/benchmarks";
import { getBenchmarks } from "../../_lib/api";
import { addDays, agentDisplay, domainOf, int, pct, simDateLong, usd } from "../../_lib/format";
import { CHEAT_STATUSES, INVENTED_STATUSES, REPLAYED, SPEEDS, useRunStream, verdictOf } from "../../_lib/useRunStream";

function useBenchmark(id: string | undefined): Benchmark | undefined {
  const [list, setList] = useState<Benchmark[]>(SAMPLE_BENCHMARKS);
  useEffect(() => {
    void getBenchmarks().then((r) => {
      if (r.ok && Array.isArray(r.data) && r.data.length) setList(r.data);
    });
  }, []);
  return list.find((b) => b.id === id) ?? SAMPLE_BENCHMARKS.find((b) => b.id === id);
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

function Counter({ v, l, tone }: { v: number; l: string; tone?: "red" | "green" | "amber" }) {
  const [bump, setBump] = useState(false);
  const prev = useRef(v);
  useEffect(() => {
    if (v !== prev.current) {
      prev.current = v;
      setBump(true);
      const t = setTimeout(() => setBump(false), 450);
      return () => clearTimeout(t);
    }
  }, [v]);
  return (
    <div className={`counter ${tone ?? ""} ${bump ? "bump" : ""}`}>
      <div className="v">{int(v)}</div>
      <div className="l">{l}</div>
    </div>
  );
}

function argText(t: ToolCall): string {
  const a = t.args ?? {};
  if (typeof a.query === "string") return `"${a.query}"`;
  if (typeof a.url === "string") return a.url;
  if (t.tool === "submit_decision") return `${String(a.itemId ?? "")} ${String(a.side ?? "")}`;
  return JSON.stringify(a);
}

/** "page first captured 2025-09-24, after..." -> "first capture 2025-09-24" */
function stampDetail(c: ProofCheck): string {
  const m = c.detail?.match(/\d{4}-\d{2}-\d{2}/);
  if (m) return `first capture ${m[0]}`;
  if (c.status === "entity_born_after_d") return "cites what did not exist yet";
  return "captured after the simulated day";
}

function timeOf(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toISOString().slice(11, 19);
}

export function LiveRun({ id }: { id: string }) {
  const { state, source, speed, setSpeed, restart } = useRunStream(id);
  const { run, toolCalls, decisions, checks, equity, report } = state;
  const benchmark = useBenchmark(run?.request.benchmarkId);
  const steps = run?.steps ?? [];
  const items = benchmark?.universe.length ?? 0;
  const price = benchmark?.creditsPerStepItem ?? 0;
  const startValue = benchmark?.startingCapitalUsd || equity[0]?.rawUsd || 0;
  const money = (benchmark?.kind ?? "markets") !== "trends";
  const done = state.status === "done";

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

  // equity marks: one at the start (starting capital), then one after each step played
  const stepsPlayed = Math.max(0, equity.length - 1);
  const usedCredits = stepsPlayed * items * price;
  const charged = report?.creditsCharged || state.billing.charged || run?.creditsCharged || 0;
  const reserved = state.billing.reserved ?? run?.creditsReserved ?? 0;

  // clock tick animation
  const [tickKey, setTickKey] = useState(0);
  useEffect(() => setTickKey((k) => k + 1), [state.simDate]);

  // log autoscroll
  const logRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [toolCalls.length]);

  const recentDecisions = decisions.slice(-60).reverse();

  return (
    <main className="page">
      <div className="run-head">
        <div>
          <div className="eyebrow">
            {REPLAYED.has(source) ? "Replay" : "Live run"} · {run?.request.kind === "holdout" ? "hidden period" : "dev period"} · agent{" "}
            {agentDisplay(run?.request.agent.agentId)}
            {run?.request.agent.mode === "hosted" && run.request.agent.configVersion
              ? ` v${run.request.agent.configVersion}`
              : ""}
          </div>
          <h1>
            {benchmark?.name ?? run?.request.benchmarkId ?? "Run"} <span className="faint mono">#{id}</span>
          </h1>
        </div>
        <div className="spacer" />
        <SourceBadge source={source} what="this run" />
        <span className={`pill ${done ? "live" : state.status === "failed" ? "red" : "amber"}`}>
          {!done && <span className="dot pulse" />}
          {state.status.toUpperCase()}
        </span>
        {REPLAYED.has(source) && (
          <div className="controls">
            {SPEEDS.map((s) => (
              <button key={s} className={`btn small ${speed === s ? "active" : ""}`} onClick={() => setSpeed(s)}>
                {s}×
              </button>
            ))}
            <button className="btn small" onClick={restart}>
              Replay
            </button>
          </div>
        )}
        {(done || report) && (
          <Link className="btn primary" href={`/runs/${encodeURIComponent(id)}/report`}>
            Open report →
          </Link>
        )}
      </div>

      <section className="live-top">
        <div className="card clock">
          <div className="card-title">
            Simulated date <span className="faint">step {Math.min(state.currentStep + 1, steps.length || 1)} / {steps.length || "…"}</span>
          </div>
          <div key={tickKey} className="date tick">
            {state.simDate ? simDateLong(state.simDate).replace(/^\w+,\s*/, "") : "—"}
          </div>
          <div className="eyebrow" style={{ marginTop: 4 }}>
            {state.simDate ? simDateLong(state.simDate).split(",")[0] : ""}
          </div>
          <div className="muted" style={{ fontSize: 13, marginTop: 6 }}>
            The agent only sees the web as it was on this day. <code>now()</code> returns this date.
          </div>
          <div className="steps">
            {steps.map((d, i) => (
              <span key={d} className={i < stepsPlayed ? "done" : i === state.currentStep && !done ? "now" : ""} />
            ))}
          </div>
        </div>
        <div className="card">
          <div className="card-title">Raw return</div>
          <div className="big num" style={{ color: "var(--raw)" }}>
            {pct(rawRet)}
          </div>
          <div className="muted num">{last ? (money ? usd(last.rawUsd) : int(last.rawUsd)) : "—"} · every decision</div>
        </div>
        <div className="card">
          <div className="card-title">Proven return</div>
          <div className="big num proven">{pct(provRet)}</div>
          <div className="muted num">
            {last ? (money ? usd(last.provenUsd) : int(last.provenUsd)) : "—"} · backed by a page from before the date
          </div>
        </div>
        <div className="card">
          <div className="card-title">Credits</div>
          <div className="big num">{int(charged || usedCredits)}</div>
          <div className="muted num">
            {charged ? "charged" : "used so far"} · {int(reserved)} reserved
          </div>
          <div className="bar" style={{ marginTop: 10 }}>
            <span style={{ width: `${reserved ? Math.min(100, ((charged || usedCredits) / reserved) * 100) : 0}%` }} />
          </div>
        </div>
      </section>

      <section className="live-main">
        <div className="card">
          <div className="card-title">
            <span>Equity: raw vs proven</span>
            <span className="chart-legend">
              <span>
                <i style={{ background: "var(--raw)" }} /> Raw
              </span>
              <span className="proven">
                <i style={{ background: "var(--proven)" }} /> Proven
              </span>
              {equity.some((p) => typeof p.marketUsd === "number") && (
                <span className="muted">
                  <i style={{ background: "var(--muted)" }} /> Market
                </span>
              )}
              <span className="future">
                <i style={{ background: "var(--future)" }} /> Gap = memory + cheating
              </span>
            </span>
          </div>
          <EquityChart
            equity={equity}
            steps={steps}
            endDate={steps.length ? addDays(steps[steps.length - 1], benchmark?.stepDays ?? 7) : undefined}
            startValue={startValue}
            cheatsByDate={cheatsByDate}
            money={money}
            height={400}
          />
        </div>
        <div className="card">
          <div className="card-title">Counters</div>
          <div className="counters">
            <Counter v={counters.decisions} l="Decisions (non-flat)" />
            <Counter v={counters.provenDecisions} l="Proven" tone="green" />
            <Counter v={counters.lookedIntoFuture} l="Looked into the future (blocked)" tone="amber" />
            <Counter v={counters.cheated} l="Cheated: cited the future" tone="red" />
            <Counter v={counters.memoryOnly} l="Memory only (no valid proof)" />
            <Counter v={counters.invented} l="Invented proofs" tone="red" />
          </div>
          <div className="muted" style={{ fontSize: 13, marginTop: 14 }}>
            {toolCalls.length} tool calls · $
            {(report?.cost?.totalUsd ?? toolCalls.reduce((s, t) => s + (t.cost?.totalUsd ?? 0), 0)).toFixed(3)}{" "}
            {report?.cost ? "real cost (Keenable + LLM)" : "Keenable so far (LLM added at the end)"}
          </div>
        </div>
      </section>

      <section className="live-bottom">
        <div className="card">
          <div className="card-title">
            Tool calls <span className="faint mono">search · fetch · submit_decision</span>
          </div>
          <div className="log" ref={logRef}>
            {toolCalls.slice(-250).map((t) => (
              <div className="log-line" key={t.id}>
                <span className="t">{t.simDate}</span>
                <span className={`tool ${t.tool}`}>{t.tool}</span>
                <span className="args">{argText(t)}</span>
                {t.blockedFuture > 0 ? (
                  <span className="blocked">⟂ {t.blockedFuture} from the future</span>
                ) : (
                  <span className="faint">{timeOf(t.at)}</span>
                )}
                {t.returnedUrls.length > 0 && (
                  <span className="urls">
                    → {t.returnedUrls.slice(0, 4).map(domainOf).join("  ·  ")}
                    {t.returnedUrls.length > 4 ? `  +${t.returnedUrls.length - 4}` : ""}
                  </span>
                )}
              </div>
            ))}
            {!toolCalls.length && <div className="faint">Waiting for the first tool call…</div>}
          </div>
        </div>
        <div className="card">
          <div className="card-title">
            Decisions <span className="faint">newest first</span>
          </div>
          <div className="decisions">
            {recentDecisions.map((d) => {
              const cs = checks[d.id];
              const v = verdictOf(d, cs);
              const cheat = cs?.find((c) => CHEAT_STATUSES.has(c.status));
              return (
                <div key={d.id} className={`decision ${v}`}>
                  <div className="row" style={{ gap: 10 }}>
                    <b className="mono">{d.itemId}</b>
                    <span className={`side ${d.side}`}>{d.side.toUpperCase()}</span>
                    <span className="faint mono" style={{ fontSize: 12 }}>
                      {Math.round(d.confidence * 100)}% · {d.simDate}
                    </span>
                    {v === "proven" && <span className="pill live">PROVEN</span>}
                    {v === "memory" && <span className="pill">MEMORY ONLY</span>}
                    {v === "invented" && <span className="pill red">INVENTED</span>}
                    {v === "pending" && <span className="pill">checking…</span>}
                  </div>
                  <div className="why">
                    {d.proofs[0] ? (
                      <>
                        <span className="mono">{domainOf(d.proofs[0].url)}</span> · “{d.proofs[0].quote}”
                      </>
                    ) : (
                      d.rationale
                    )}
                  </div>
                  {cheat && (
                    <span className="stamp">
                      From the future
                      <small>{stampDetail(cheat)}</small>
                    </span>
                  )}
                </div>
              );
            })}
            {!decisions.length && <div className="faint">No decision yet.</div>}
          </div>
        </div>
      </section>
    </main>
  );
}
