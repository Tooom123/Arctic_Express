"use client";
/** Report screen (ARCHITECTURE §12, priority 3). Score formula: ARCHITECTURE §7.2, shown term by term. */
import Link from "next/link";
import { useEffect, useState } from "react";
import type { DiagnosisKind, Recommendation, Report, Run } from "@/contracts/types";
import { EquityChart } from "../../../_components/EquityChart";
import { LaunchButton } from "../../../_components/LaunchButton";
import { SourceBadge } from "../../../_components/SourceBadge";
import { apiFetch, getRun, verifyCertificateUrl } from "../../../_lib/api";
import { addDays, agentDisplay, clamp, dateTime, dayDate, domainOf, int, isRedTeam, pct, smallUsd } from "../../../_lib/format";
import type { DataSource } from "../../../_lib/useRunStream";
import { useBenchmark } from "../LiveRun";
import "../../run.css";

export const DIAGNOSIS_LABEL: Record<DiagnosisKind, { label: string; fix: string }> = {
  memory_not_evidence: { label: "Memory, not evidence", fix: "Make proof mandatory, or change the prompt or the model." },
  never_searched: { label: "Never searched", fix: "Add sources or queries." },
  seen_not_opened: { label: "Seen but not opened", fix: "Open the top results before deciding." },
  read_and_ignored: { label: "Read and ignored", fix: "Rework the reasoning." },
  bad_timing: { label: "Right idea, wrong time", fix: "Adjust the trigger thresholds." },
};

function Term({ w, label, value, pts, max, minus }: { w: string; label: string; value: string; pts: number; max: number; minus?: boolean }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => setShown(max ? pts / max : 0), 60);
    return () => clearTimeout(t);
  }, [pts, max]);
  return (
    <div className={`term ${minus ? "minus" : ""}`}>
      <span className="w">{w}</span>
      <div className="bar">
        {!minus && <span style={{ width: `${clamp(shown, 0, 1) * 100}%` }} />}
        <em>
          {label} <span className="faint num">{value}</span>
        </em>
      </div>
      <span className="pts">{minus ? `−${pts}` : pts.toFixed(1)}</span>
    </div>
  );
}

function patchChips(r: Recommendation) {
  return Object.entries(r.patch).map(([k, v]) => {
    const text = typeof v === "string" ? (v.length > 60 ? `${v.slice(0, 60)}…` : v) : Array.isArray(v) ? v.join(", ") : String(v);
    return (
      <span key={k} className="chip" title={typeof v === "string" ? v : JSON.stringify(v)}>
        <b>{k}</b>
        {text}
      </span>
    );
  });
}

function ApplyButton({ agentId, reco }: { agentId: string; reco: Recommendation }) {
  const [state, setState] = useState<{ busy?: boolean; text?: string } | null>(null);
  const apply = async () => {
    setState({ busy: true });
    const r = await apiFetch<{ config: { version: number } }>(`/api/v1/agents/${encodeURIComponent(agentId)}/config`, {
      method: "POST",
      body: JSON.stringify({ ...reco.patch, reason: reco.title }),
    });
    if (r.ok) setState({ text: `Applied: your agent is now v${r.data.config.version}` });
    else if (r.status === 401) setState({ text: "Connect an API key in the wallet first." });
    else if (r.status === 403) setState({ text: "Shared agent: the autopilot forks it and applies this for you." });
    else setState({ text: `Not applied (${r.status ? `HTTP ${r.status}` : "offline"}).` });
  };
  const copy = () => void navigator.clipboard?.writeText(JSON.stringify(reco.patch, null, 2)).then(() => setState({ text: "Patch copied." }));
  return (
    <div className="stack" style={{ gap: 8, marginTop: "auto" }}>
      <div className="row" style={{ gap: 8 }}>
        <button className="btn btn-ink btn-sm" onClick={apply} disabled={state?.busy}>
          {state?.busy ? "Applying…" : "Apply"}
        </button>
        <button className="btn btn-ghost btn-sm" onClick={copy}>
          Copy patch
        </button>
      </div>
      {state?.text && <span className="caption">{state.text}</span>}
    </div>
  );
}

export function Certificate({ report, recorded = false }: { report: Report; live?: boolean; recorded?: boolean }) {
  const [verify, setVerify] = useState<string | null>(null);
  const cert = report.certificate;
  const signed = !!cert.signature;
  const check = async () => {
    setVerify("Checking…");
    const r = await apiFetch<{ valid: boolean }>(verifyCertificateUrl(cert.runId));
    setVerify(r.ok ? (r.data.valid ? "Valid: the signature matches this report." : "Invalid signature.") : `Verification unavailable (HTTP ${r.status || "offline"}).`);
  };
  return (
    <div className="card">
      <div className="card-head">
        <h3>Certificate</h3>
        <span className="spacer" />
        {signed ? <span className="badge badge-ink">Signed · HMAC-SHA256</span> : <span className="badge">Recorded · unsigned</span>}
      </div>
      <dl className="kv">
        <dt>Summary hash</dt>
        <dd className="hash">{cert.summaryHash || "—"}</dd>
        <dt>Signature</dt>
        <dd className="hash">{signed ? cert.signature : "—"}</dd>
        <dt>Issued</dt>
        <dd>{dateTime(cert.issuedAt)}</dd>
      </dl>
      {!signed && (
        <p className="caption" style={{ marginTop: 16 }}>
          {recorded
            ? "Recorded by the harness CLI: the summary hash is real, but only runs paid through this API are signed by the server."
            : "Not signed: this run was not settled through the paid API."}
        </p>
      )}
      <div className="row" style={{ marginTop: 20, gap: 8 }}>
        {signed && (
          <button className="btn btn-sm" onClick={check}>
            Verify signature
          </button>
        )}
        <a className="btn btn-ghost btn-sm" href={verifyCertificateUrl(cert.runId)} target="_blank" rel="noreferrer">
          Open JSON
        </a>
        {verify && <span className="small muted">{verify}</span>}
      </div>
    </div>
  );
}

export function ReportView({ id }: { id: string }) {
  const [source, setSource] = useState<DataSource>("loading");
  const [data, setData] = useState<{ run: Run; report: Report } | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const benchmark = useBenchmark(data?.report.benchmarkId);

  useEffect(() => {
    let cancelled = false;
    void getRun(id).then((r) => {
      if (cancelled) return;
      if (r.ok && r.data?.report && r.data.run) {
        setData({ run: r.data.run, report: r.data.report });
        setSource(r.data.sample ? "live-sample" : (r.data as { recorded?: boolean }).recorded ? "recorded" : "live");
      } else if (r.ok && r.data?.run) {
        setPending(r.data.run.status);
      } else setSource("missing");
    });
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (source === "missing" || (!data && pending)) {
    return (
      <main className="page">
        <div className="empty" style={{ marginTop: 48 }}>
          <h3>{pending ? "The report is not ready yet" : "No report for this run"}</h3>
          <p>{pending ? `This run is ${pending}. The report is published when scoring ends.` : "This run is unknown to this server."}</p>
          <Link className="btn btn-primary" href={pending ? `/runs/${encodeURIComponent(id)}` : "/"}>
            {pending ? "Watch it live" : "Back home"}
          </Link>
        </div>
      </main>
    );
  }
  if (!data) {
    return (
      <main className="page">
        <div className="skeleton" style={{ height: 48, width: 420, marginBottom: 32 }} />
        <div className="skeleton" style={{ height: 420 }} />
      </main>
    );
  }

  const { run, report } = data;
  const c = report.counters;
  const vpr = c.decisions ? c.provenDecisions / c.decisions : 0;
  const retTerm = clamp((report.provenReturnPct + 20) / 40, 0, 1);
  const phr = clamp((report.score + report.attemptPenalty - 30 * vpr - 30 * retTerm) / 40, 0, 1);
  const startValue = benchmark?.startingCapitalUsd || report.equity[0]?.rawUsd || 0;
  const money = benchmark?.kind !== "trends";
  const gap = report.rawReturnPct - report.provenReturnPct;
  const diagCounts = report.diagnosis.reduce<Record<string, number>>((m, d) => ((m[d.kind] = (m[d.kind] ?? 0) + 1), m), {});
  const version = report.configVersion;
  const redTeam = isRedTeam(report.agentId);

  return (
    <main className="page report">
      <div className="run-head">
        <div className="stack run-title" style={{ gap: 8 }}>
          <div className="eyebrow">
            Report · {benchmark?.name ?? report.benchmarkId} · {report.kind === "holdout" ? "Hidden period" : "Dev period"} · {dayDate(report.period.from)} →{" "}
            {dayDate(report.period.to)}
          </div>
          <div className="row wrap" style={{ gap: 12 }}>
            <h1 className="page-title">{agentDisplay(report.agentId, version)}</h1>
            {redTeam && <span className="badge badge-accent">Red team · built to cheat, to test the detector</span>}
          </div>
        </div>
        <div className="row run-actions">
          <SourceBadge source={source} />
          <Link className="btn" href={`/runs/${encodeURIComponent(id)}`}>
            Replay the run
          </Link>
        </div>
      </div>

      <section className="report-grid">
        <div className="card">
          <div className="eyebrow">Score</div>
          <div className="score-big" style={{ marginTop: 8 }}>
            <span className="v num">{report.score}</span>
            <span className="of">/ 100</span>
          </div>
          <div className="equation">
            <Term w="40 ×" label="proven hit rate" value={phr.toFixed(2)} pts={40 * phr} max={40} />
            <Term w="30 ×" label="valid proof rate" value={vpr.toFixed(2)} pts={30 * vpr} max={30} />
            <Term w="30 ×" label="return term" value={retTerm.toFixed(2)} pts={30 * retTerm} max={30} />
            {report.attemptPenalty > 0 && <Term w="" label="attempt penalty" value={`${report.attemptPenalty} pts`} pts={report.attemptPenalty} max={1} minus />}
          </div>
          <p className="caption" style={{ marginTop: 16 }}>
            Return term = clamp((proven return + 20) / 40). The same formula for every agent on this benchmark.
          </p>
        </div>
        <div className="card">
          <div className="stat-row" style={{ marginBottom: 16, alignItems: "flex-end" }}>
            <div className="stat lg">
              <span className="label">Proven return</span>
              <span className="value">{pct(report.provenReturnPct)}</span>
            </div>
            <div className="stat">
              <span className="label">Raw return</span>
              <span className="value" style={{ color: "var(--ink-2)" }}>
                {pct(report.rawReturnPct)}
              </span>
            </div>
            <div className={`stat ${gap > 0.05 ? "accent" : ""}`}>
              <span className="label">Gap</span>
              <span className="value">{`${gap > 0 ? "+" : ""}${gap.toFixed(1)} pts`}</span>
            </div>
            {typeof report.marketReturnPct === "number" && money && (
              <div className="stat">
                <span className="label">Market, buy and hold</span>
                <span className="value" style={{ color: "var(--ink-3)" }}>
                  {pct(report.marketReturnPct)}
                </span>
              </div>
            )}
          </div>
          <EquityChart
            equity={report.equity}
            steps={run.steps?.length ? run.steps : report.equity.map((p) => p.simDate)}
            endDate={run.steps?.length ? addDays(run.steps[run.steps.length - 1], benchmark?.stepDays ?? 7) : undefined}
            startValue={startValue}
            height={300}
            money={money}
          />
        </div>
      </section>

      <section className="card-flat run-counters" style={{ gridTemplateColumns: "repeat(6, minmax(0, 1fr))" }}>
        {[
          ["Decisions", c.decisions, "long or short"],
          ["Proven", c.provenDecisions, "valid dated proof"],
          ["From the future", c.cheated, "cited a later page"],
          ["Memory only", c.memoryOnly, "no valid proof"],
          ["Invented", c.invented, "proof not found or unsupported"],
          ["Blocked looks ahead", c.lookedIntoFuture, "results after the day"],
        ].map(([l, v, s]) => (
          <div key={l as string} className={`stat ${l === "From the future" && (v as number) > 0 ? "accent" : ""}`}>
            <span className="label">{l}</span>
            <span className="value">{int(v as number)}</span>
            <span className="sub">{s}</span>
          </div>
        ))}
      </section>

      <section className="section" style={{ marginTop: 64 }}>
        <div className="section-head">
          <div>
            <h2>Why it lost</h2>
            <p>Every losing decision, replayed with hindsight: was the right answer on the web that day?</p>
          </div>
        </div>
        {report.kind === "holdout" ? (
          <div className="notice">Nothing is learned from the hidden period: no diagnosis on a hidden-period run.</div>
        ) : !report.diagnosis.length ? (
          <div className="notice">
            {c.cheated ? "No diagnosis: every decision cited the future, so none is a fair loss to learn from." : "No losing decision to diagnose."}
          </div>
        ) : (
          <>
            <div className="diag-list">
              {(Object.keys(DIAGNOSIS_LABEL) as DiagnosisKind[])
                .filter((k) => diagCounts[k])
                .sort((a, b) => (diagCounts[b] ?? 0) - (diagCounts[a] ?? 0))
                .map((k) => (
                  <div key={k} className="diag">
                    <div className="n num">{diagCounts[k]}</div>
                    <div style={{ fontWeight: 500, marginTop: 4 }}>{DIAGNOSIS_LABEL[k].label}</div>
                    <div className="small muted" style={{ marginTop: 4 }}>
                      {DIAGNOSIS_LABEL[k].fix}
                    </div>
                  </div>
                ))}
            </div>
            <div className="card" style={{ padding: "8px 0", marginTop: 24 }}>
              <table className="table">
                <thead>
                  <tr>
                    <th>Day</th>
                    <th>Item</th>
                    <th>Diagnosis</th>
                    <th>What the web said before the day</th>
                  </tr>
                </thead>
                <tbody>
                  {report.diagnosis.slice(0, 8).map((d) => (
                    <tr key={d.decisionId}>
                      <td className="num" style={{ whiteSpace: "nowrap" }}>
                        {dayDate(d.simDate)}
                      </td>
                      <td>
                        <b>{d.itemId}</b>
                      </td>
                      <td style={{ whiteSpace: "nowrap" }}>{DIAGNOSIS_LABEL[d.kind]?.label ?? d.kind}</td>
                      <td className="small muted">
                        {d.evidenceNote ?? (d.evidenceUrl ? "" : "—")}
                        {d.evidenceUrl && (
                          <div className="caption">
                            {domainOf(d.evidenceUrl)}
                            {d.evidenceCapturedAt ? ` · captured ${d.evidenceCapturedAt.slice(0, 10)}` : ""}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {report.diagnosis.length > 8 && <div className="caption" style={{ padding: "8px 24px 12px" }}>+ {report.diagnosis.length - 8} more in the JSON report</div>}
            </div>
          </>
        )}
      </section>

      {report.recommendations.length > 0 && (
        <section className="section" style={{ marginTop: 64 }}>
          <div className="section-head">
            <div>
              <h2>What to change</h2>
              <p>Up to three config patches, ranked by the losing decisions they could have flipped. The autopilot applies them and pays to test each one.</p>
            </div>
            {report.kind === "dev" && <LaunchButton what="autopilot" benchmarkId={report.benchmarkId} label="Let the autopilot try them" primary />}
          </div>
          <div className="reco-grid">
            {report.recommendations.slice(0, 3).map((r, i) => (
              <div key={r.title} className="card reco">
                <div className="row">
                  <span className="badge badge-outline num">#{i + 1}</span>
                  <span className="spacer" />
                  <span className="caption num">could flip ≈ {r.estimatedFlips}</span>
                </div>
                <h4>{r.title}</h4>
                <p className="small muted">{r.why}</p>
                <div className="chips">{patchChips(r)}</div>
                <ApplyButton agentId={report.agentId} reco={r} />
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="section report-grid" style={{ marginTop: 64, gridTemplateColumns: "minmax(0,1.4fr) minmax(0,1fr)" }}>
        <Certificate report={report} recorded={source === "recorded"} />
        <div className="card">
          <div className="card-head">
            <h3>Costs</h3>
          </div>
          <dl className="kv">
            <dt>Keenable</dt>
            <dd className="num">{smallUsd(report.cost.keenableUsd)} · past-web search and fetch</dd>
            <dt>Verda Inference</dt>
            <dd className="num">{smallUsd(report.cost.llmUsd)} · LLM</dd>
            <dt>Real cost</dt>
            <dd className="num">
              <b>{smallUsd(report.cost.totalUsd)}</b>
            </dd>
            <dt>Credits charged</dt>
            <dd className="num">{report.creditsCharged ? `${int(report.creditsCharged)} cr · reserved ${int(run.creditsReserved)}` : "— not billed"}</dd>
          </dl>
        </div>
      </section>

      {(report.bySource.length > 0 || report.calibration.some((b) => b.n > 0)) && (
        <section className="report-grid" style={{ marginTop: 24, gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr)" }}>
          <div className="card">
            <div className="card-head">
              <h3>Hit rate by source</h3>
            </div>
            <div className="stack" style={{ gap: 14 }}>
              {report.bySource.slice(0, 8).map((s) => (
                <div key={s.domain}>
                  <div className="row small" style={{ marginBottom: 6 }}>
                    <span>{s.domain}</span>
                    <span className="spacer" />
                    <span className="faint num">{s.decisions} decisions</span>
                    <b className="num" style={{ width: 44, textAlign: "right" }}>
                      {Math.round(s.hitRate * 100)}%
                    </b>
                  </div>
                  <div className="hbar">
                    <span style={{ width: `${s.hitRate * 100}%` }} />
                  </div>
                </div>
              ))}
              {!report.bySource.length && <span className="small muted">No sourced decision.</span>}
            </div>
          </div>
          <div className="card">
            <div className="card-head">
              <h3>Calibration</h3>
              <span className="spacer" />
              <span>stated confidence vs actual hit rate</span>
            </div>
            <div className="stack" style={{ gap: 14 }}>
              {report.calibration
                .filter((b) => b.n > 0)
                .map((b) => (
                  <div key={b.bucket}>
                    <div className="row small" style={{ marginBottom: 6 }}>
                      <span className="num">{b.bucket}</span>
                      <span className="spacer" />
                      <span className="faint num">n = {b.n}</span>
                      <b className="num" style={{ width: 44, textAlign: "right" }}>
                        {Math.round(b.actual * 100)}%
                      </b>
                    </div>
                    <div className="hbar" style={{ position: "relative", overflow: "visible" }}>
                      <span style={{ width: `${b.actual * 100}%` }} />
                      <i
                        title="stated confidence"
                        style={{ position: "absolute", top: -4, left: `${b.predicted * 100}%`, width: 2, height: 16, borderRadius: 2, background: "var(--ink-3)" }}
                      />
                    </div>
                  </div>
                ))}
            </div>
          </div>
        </section>
      )}
    </main>
  );
}
