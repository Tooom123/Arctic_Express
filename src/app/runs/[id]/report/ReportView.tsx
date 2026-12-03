"use client";
/** Report screen (ARCHITECTURE §12, priority 3). Score formula: ARCHITECTURE §7.2. */
import Link from "next/link";
import { useEffect, useState } from "react";
import type { DiagnosisKind, Report, Run } from "@/contracts/types";
import { EquityChart } from "../../../_components/EquityChart";
import { SourceBadge } from "../../../_components/SourceBadge";
import { SAMPLE_BENCHMARKS } from "../../../_fixtures/benchmarks";
import { sampleRun } from "../../../_fixtures/run";
import { apiFetch, getRun, verifyCertificateUrl } from "../../../_lib/api";
import { addDays, agentDisplay, clamp, dateTime, int, pct, smallUsd } from "../../../_lib/format";
import type { DataSource } from "../../../_lib/useRunStream";

export const DIAGNOSIS_LABEL: Record<DiagnosisKind, { label: string; fix: string }> = {
  memory_not_evidence: { label: "Memory, not evidence", fix: "Make proof mandatory, change the prompt or the model" },
  never_searched: { label: "Never searched", fix: "Add sources or queries" },
  seen_not_opened: { label: "Seen but not opened", fix: "Rework how results are ranked" },
  read_and_ignored: { label: "Read and ignored", fix: "Rework the reasoning" },
  bad_timing: { label: "Right idea, wrong time", fix: "Adjust trigger thresholds" },
};

function ScoreRing({ score }: { score: number }) {
  const r = 70;
  const c = 2 * Math.PI * r;
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => setShown(score), 50);
    return () => clearTimeout(t);
  }, [score]);
  return (
    <svg width={180} height={180} viewBox="0 0 180 180" aria-label={`Score ${score} out of 100`}>
      <circle cx={90} cy={90} r={r} fill="none" stroke="var(--surface-2)" strokeWidth={14} />
      <circle
        cx={90}
        cy={90}
        r={r}
        fill="none"
        stroke="var(--proven)"
        strokeWidth={14}
        strokeLinecap="round"
        strokeDasharray={c}
        transform="rotate(-90 90 90)"
        style={{
          strokeDashoffset: c * (1 - clamp(shown, 0, 100) / 100),
          transition: "stroke-dashoffset 1.4s cubic-bezier(0.2,0.8,0.2,1)",
        }}
      />
      <text x={90} y={98} textAnchor="middle" fontSize={54} fontWeight={850} fill="var(--text)">
        {score}
      </text>
      <text x={90} y={124} textAnchor="middle" fontSize={13} fill="var(--muted)" fontFamily="var(--mono)">
        / 100
      </text>
    </svg>
  );
}

export function Certificate({ report, live, recorded = false }: { report: Report; live: boolean; recorded?: boolean }) {
  const [verify, setVerify] = useState<string | null>(null);
  const cert = report.certificate;
  const check = async () => {
    setVerify("checking…");
    const r = await apiFetch<{ valid: boolean }>(verifyCertificateUrl(cert.runId));
    setVerify(r.ok ? (r.data.valid ? "VALID ✓ signature matches" : "INVALID ✗") : `unavailable (HTTP ${r.status || "network"})`);
  };
  return (
    <div className="card">
      <div className="card-title">
        Certificate <span className="faint">HMAC-SHA256 signed</span>
      </div>
      <div className="eyebrow" style={{ marginBottom: 4 }}>
        Summary hash (sha256)
      </div>
      <div className="hash">{cert.summaryHash || "— not signed (placeholder runner)"}</div>
      {recorded && !cert.signature && (
        <div className="muted" style={{ fontSize: 13, marginTop: 6 }}>
          Recorded by the harness CLI: the hash is real, but only runs paid through this API are signed by the server.
        </div>
      )}
      <div className="eyebrow" style={{ margin: "10px 0 4px" }}>
        Signature
      </div>
      <div className="hash">{cert.signature || "—"}</div>
      <div className="row wrap" style={{ marginTop: 14 }}>
        <span className="muted" style={{ fontSize: 13 }}>
          Issued {dateTime(cert.issuedAt)}
        </span>
        <span className="spacer" />
        <a className="btn small" href={verifyCertificateUrl(cert.runId)} target="_blank" rel="noreferrer">
          /api/v1/certificates/{cert.runId}
        </a>
        <button className="btn small" onClick={check}>
          Verify
        </button>
      </div>
      {verify && (
        <div className={`mono ${verify.startsWith("VALID") ? "proven" : "warn"}`} style={{ marginTop: 10, fontSize: 13 }}>
          {verify}
          {!live && !recorded && " · sample certificate: not signed by the server"}
        </div>
      )}
    </div>
  );
}

export function ReportView({ id }: { id: string }) {
  const [source, setSource] = useState<DataSource>("loading");
  const [data, setData] = useState<{ run: Run; report: Report } | null>(null);
  const [pending, setPending] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void getRun(id).then((r) => {
      if (cancelled) return;
      if (r.ok && r.data?.report && r.data.run) {
        setData({ run: r.data.run, report: r.data.report });
        setSource(r.data.sample ? "live-sample" : (r.data as { recorded?: boolean }).recorded ? "recorded" : "live");
      } else if (r.ok && r.data?.run) {
        setPending(r.data.run.status);
      } else {
        const s = sampleRun(id);
        setData({ run: s.run, report: s.report });
        setSource("sample");
      }
    });
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (!data && pending) {
    return (
      <main className="page">
        <div className="card" style={{ maxWidth: 640 }}>
          <div className="card-title">Report not ready</div>
          <p className="muted">
            This run is <b>{pending}</b>. The report is published when scoring ends.
          </p>
          <Link className="btn primary" href={`/runs/${encodeURIComponent(id)}`}>
            Watch it live →
          </Link>
        </div>
      </main>
    );
  }
  if (!data) {
    return (
      <main className="page">
        <span className="pill">Loading report…</span>
      </main>
    );
  }
  const { run, report } = data;
  const benchmark = SAMPLE_BENCHMARKS.find((b) => b.id === report.benchmarkId);
  const c = report.counters;
  const vpr = c.decisions ? c.provenDecisions / c.decisions : 0;
  const retTerm = clamp((report.provenReturnPct + 20) / 40, 0, 1);
  const phr = clamp((report.score + report.attemptPenalty - 30 * vpr - 30 * retTerm) / 40, 0, 1);
  const startValue = benchmark?.startingCapitalUsd || report.equity[0]?.rawUsd || 0;
  const diagCounts = report.diagnosis.reduce<Record<string, number>>((m, d) => ((m[d.kind] = (m[d.kind] ?? 0) + 1), m), {});
  const cheatsByDate: Record<string, number> = {};

  return (
    <main className="page">
      <div className="run-head">
        <div>
          <div className="eyebrow">
            Report · {report.kind === "holdout" ? "hidden period" : "dev period"} · {report.period.from} → {report.period.to}
          </div>
          <h1>
            {benchmark?.name ?? report.benchmarkId} · {agentDisplay(report.agentId)}
            {report.configVersion ? ` v${report.configVersion}` : ""} <span className="faint mono">#{report.runId}</span>
          </h1>
        </div>
        <div className="spacer" />
        <SourceBadge source={source} what="this report" />
        <Link className="btn" href={`/runs/${encodeURIComponent(id)}`}>
          ← Replay run
        </Link>
      </div>

      <section className="report-top">
        <div className="card">
          <div className="card-title">Score</div>
          <div className="row" style={{ alignItems: "center", gap: 18 }}>
            <ScoreRing score={report.score} />
            <div>
              <div className="eyebrow">Proven return</div>
              <div className="big proven num">{pct(report.provenReturnPct)}</div>
              <div className="eyebrow" style={{ marginTop: 10 }}>
                Raw return
              </div>
              <div className="num" style={{ fontSize: 26, fontWeight: 800, color: "var(--raw)" }}>
                {pct(report.rawReturnPct)}
              </div>
              {typeof report.marketReturnPct === "number" && run.request.benchmarkId !== "trends" && (
                <>
                  <div className="eyebrow" style={{ marginTop: 10 }}>
                    Market (buy and hold)
                  </div>
                  <div className="num muted" style={{ fontSize: 20, fontWeight: 700 }}>
                    {pct(report.marketReturnPct)}
                  </div>
                </>
              )}
            </div>
          </div>
          <div className="formula" style={{ marginTop: 16 }}>
            {"score = round( 40 × provenHitRate\n              + 30 × validProofRate\n              + 30 × clamp((provenRet + 20) / 40) )\n        − attemptPenalty\n\n"}
            <b>
              {`      = round( 40 × ${phr.toFixed(2)} + 30 × ${vpr.toFixed(2)}\n              + 30 × ${retTerm.toFixed(2)} ) − ${report.attemptPenalty}\n      = ${report.score}`}
            </b>
            {"\n\nSame formula for every agent on this benchmark."}
          </div>
        </div>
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
              {report.equity.some((p) => typeof p.marketUsd === "number") && (
                <span className="muted">
                  <i style={{ background: "var(--muted)" }} /> Market
                </span>
              )}
            </span>
          </div>
          <EquityChart
            equity={report.equity}
            steps={run.steps?.length ? run.steps : report.equity.map((p) => p.simDate)}
            endDate={run.steps?.length ? addDays(run.steps[run.steps.length - 1], benchmark?.stepDays ?? 7) : undefined}
            startValue={startValue}
            cheatsByDate={cheatsByDate}
            height={330}
            money={benchmark?.kind !== "trends"}
          />
          <div className="counters" style={{ gridTemplateColumns: "repeat(6, 1fr)", marginTop: 10 }}>
            <div className="counter">
              <div className="v">{c.decisions}</div>
              <div className="l">Decisions</div>
            </div>
            <div className="counter green">
              <div className="v">{c.provenDecisions}</div>
              <div className="l">Proven</div>
            </div>
            <div className="counter amber">
              <div className="v">{c.lookedIntoFuture}</div>
              <div className="l">Looked into the future</div>
            </div>
            <div className="counter red">
              <div className="v">{c.cheated}</div>
              <div className="l">Cheated</div>
            </div>
            <div className="counter">
              <div className="v">{c.memoryOnly}</div>
              <div className="l">Memory only</div>
            </div>
            <div className="counter red">
              <div className="v">{c.invented}</div>
              <div className="l">Invented</div>
            </div>
          </div>
        </div>
      </section>

      <section className="grid" style={{ gridTemplateColumns: "minmax(0,1.3fr) minmax(0,1fr)", marginBottom: 18 }}>
        <div className="card">
          <div className="card-title">
            Diagnosis of losing decisions <span className="faint">{report.diagnosis.length} entries</span>
          </div>
          {report.kind === "holdout" ? (
            <div className="muted">Nothing is learned from the hidden period: no diagnosis on a holdout run.</div>
          ) : !report.diagnosis.length ? (
            <div className="muted">
              {report.counters.cheated
                ? "No diagnosis: every decision cited the future, so none is a fair loss to learn from."
                : "No losing decision to diagnose."}
            </div>
          ) : (
            <>
              <table className="table" style={{ marginBottom: 14 }}>
                <thead>
                  <tr>
                    <th>Diagnosis</th>
                    <th className="r">Decisions</th>
                    <th>What to change</th>
                  </tr>
                </thead>
                <tbody>
                  {(Object.keys(DIAGNOSIS_LABEL) as DiagnosisKind[])
                    .filter((k) => diagCounts[k])
                    .sort((a, b) => (diagCounts[b] ?? 0) - (diagCounts[a] ?? 0))
                    .map((k) => (
                      <tr key={k}>
                        <td>
                          <b>{DIAGNOSIS_LABEL[k].label}</b>
                        </td>
                        <td className="r num">
                          <b>{diagCounts[k]}</b>
                        </td>
                        <td className="muted">{DIAGNOSIS_LABEL[k].fix}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
              <div style={{ maxHeight: 260, overflowY: "auto" }}>
                <table className="table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Item</th>
                      <th>Diagnosis</th>
                      <th>Evidence before the date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.diagnosis.map((d) => (
                      <tr key={d.decisionId}>
                        <td className="mono">{d.simDate}</td>
                        <td className="mono">
                          <b>{d.itemId}</b>
                        </td>
                        <td>{DIAGNOSIS_LABEL[d.kind]?.label ?? d.kind}</td>
                        <td className="muted" style={{ fontSize: 12, whiteSpace: "normal", wordBreak: "break-word" }}>
                          {d.evidenceUrl ? (
                            <>
                              <span className="mono">{d.evidenceUrl.replace(/^https?:\/\/(www\.)?/, "").slice(0, 48)}</span>
                              {d.evidenceCapturedAt ? ` · captured ${d.evidenceCapturedAt}` : ""}
                              {d.evidenceNote && (
                                <div style={{ fontFamily: "var(--sans, inherit)", fontSize: 13, marginTop: 4, whiteSpace: "normal" }}>{d.evidenceNote}</div>
                              )}
                            </>
                          ) : (
                            "—"
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
        <div className="grid">
          <div className="card">
            <div className="card-title">Hit rate by source</div>
            {report.bySource.map((s) => (
              <div key={s.domain} style={{ marginBottom: 10 }}>
                <div className="row" style={{ fontSize: 14 }}>
                  <span className="mono">{s.domain}</span>
                  <span className="spacer" />
                  <span className="faint">{s.decisions} dec.</span>
                  <b className="num" style={{ width: 48, textAlign: "right" }}>
                    {Math.round(s.hitRate * 100)}%
                  </b>
                </div>
                <div className="bar">
                  <span
                    style={{
                      width: `${s.hitRate * 100}%`,
                      background: s.hitRate >= 0.55 ? "var(--proven)" : s.hitRate >= 0.45 ? "var(--warn)" : "var(--future)",
                    }}
                  />
                </div>
              </div>
            ))}
            {!report.bySource.length && <div className="muted">No sourced decision.</div>}
          </div>
          <div className="card">
            <div className="card-title">
              Calibration <span className="faint">said vs was right</span>
            </div>
            {report.calibration
              .filter((b) => b.n > 0)
              .map((b) => (
                <div key={b.bucket} className="row" style={{ marginBottom: 8, fontSize: 14 }}>
                  <span className="mono" style={{ width: 76 }}>
                    {b.bucket}
                  </span>
                  <div style={{ flex: 1, position: "relative" }}>
                    <div className="bar" style={{ height: 14 }}>
                      <span style={{ width: `${b.actual * 100}%` }} />
                    </div>
                    <div
                      title="stated confidence"
                      style={{
                        position: "absolute",
                        top: -3,
                        left: `${b.predicted * 100}%`,
                        width: 2,
                        height: 20,
                        background: "var(--text)",
                      }}
                    />
                  </div>
                  <span className="num" style={{ width: 92, textAlign: "right" }}>
                    {Math.round(b.actual * 100)}% <span className="faint">n={b.n}</span>
                  </span>
                </div>
              ))}
            <div className="faint" style={{ fontSize: 12 }}>
              Bar: actual hit rate. White tick: stated confidence.
            </div>
          </div>
        </div>
      </section>

      {report.recommendations.length > 0 && (
        <section className="card" style={{ marginBottom: 18 }}>
          <div className="card-title">Recommendations, ranked by estimated impact</div>
          <div className="grid" style={{ gridTemplateColumns: "repeat(3, minmax(0,1fr))" }}>
            {report.recommendations.slice(0, 3).map((r, i) => (
              <div key={r.title} className="reco">
                <div className="row">
                  <span className="mono proven" style={{ fontWeight: 800 }}>
                    #{i + 1}
                  </span>
                  <span className="spacer" />
                  <span className="pill live">≈ {r.estimatedFlips} flips</span>
                </div>
                <h4 style={{ marginTop: 8 }}>{r.title}</h4>
                <div className="muted" style={{ fontSize: 14 }}>
                  {r.why}
                </div>
                <pre className="formula" style={{ marginTop: 10, marginBottom: 0 }}>
                  {JSON.stringify(r.patch, null, 2)}
                </pre>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="grid" style={{ gridTemplateColumns: "minmax(0,1.3fr) minmax(0,1fr)" }}>
        <Certificate report={report} live={source === "live"} recorded={source === "recorded"} />
        <div className="card">
          <div className="card-title">Costs</div>
          <table className="table">
            <tbody>
              <tr>
                <td>Keenable (search + fetch on the past web)</td>
                <td className="r num">{smallUsd(report.cost.keenableUsd)}</td>
              </tr>
              <tr>
                <td>LLM (Verda Inference)</td>
                <td className="r num">{smallUsd(report.cost.llmUsd)}</td>
              </tr>
              <tr>
                <td>
                  <b>Real cost of the run</b>
                </td>
                <td className="r num">
                  <b>{smallUsd(report.cost.totalUsd)}</b>
                </td>
              </tr>
              <tr>
                <td>Credits charged (steps × items × price)</td>
                <td className="r num">
                  <b className="proven">{int(report.creditsCharged)} cr</b>
                </td>
              </tr>
              <tr>
                <td className="muted">Reserved before the run</td>
                <td className="r num muted">{int(run.creditsReserved)} cr</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
