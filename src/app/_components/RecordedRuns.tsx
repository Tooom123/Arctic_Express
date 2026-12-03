"use client";
/** Real runs recorded by the harness (owner: SHOW). GET /api/v1/demo/runs — every number comes from a recorded run. */
import Link from "next/link";
import { useEffect, useState } from "react";
import { getDemoRuns, type RecordedSummary } from "../_lib/api";
import { agentDisplay, modelDisplay, pct } from "../_lib/format";

export function RecordedRuns() {
  const [runs, setRuns] = useState<RecordedSummary[] | null>(null);
  useEffect(() => {
    void getDemoRuns().then((r) => setRuns(r.ok ? r.data.runs : []));
  }, []);
  if (runs && !runs.length) return null;
  return (
    <section className="section">
      <div className="section-head">
        <div>
          <h2>Recorded runs</h2>
          <p>Real runs on the Keenable Time Machine with Verda models, replayable event by event. Nothing on this page is generated.</p>
        </div>
        <Link className="btn" href="/arena">
          Open the arena
        </Link>
      </div>
      <div className="card" style={{ padding: "8px 0", overflowX: "auto" }}>
        {!runs ? (
          <div style={{ padding: 24 }}>
            <div className="skeleton" style={{ height: 160 }} />
          </div>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Benchmark</th>
                <th>Agent</th>
                <th>Period</th>
                <th className="r">Proven</th>
                <th className="r">Raw</th>
                <th className="r">Buy and hold</th>
                <th className="r">From the future</th>
                <th className="r">Score</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {runs.slice(0, 10).map((r) => (
                <tr key={r.runId}>
                  <td style={{ textTransform: "capitalize" }}>{r.benchmarkId}</td>
                  <td>
                    {agentDisplay(r.agentId, r.configVersion)}
                    <div className="caption">{r.llm ? modelDisplay(r.model) : "no LLM"}</div>
                  </td>
                  <td className="muted">{r.kind === "holdout" ? "Hidden" : "Dev"}</td>
                  <td className="r">
                    <b>{r.provenReturnPct === undefined ? "—" : pct(r.provenReturnPct)}</b>
                  </td>
                  <td className="r muted">{r.rawReturnPct === undefined ? "—" : pct(r.rawReturnPct)}</td>
                  <td className="r faint">{r.marketReturnPct === undefined || r.benchmarkId === "trends" ? "—" : pct(r.marketReturnPct)}</td>
                  <td className={`r ${r.cheated ? "accent" : "faint"}`}>{r.cheated ?? "—"}</td>
                  <td className="r">
                    <b>{r.score ?? "—"}</b>
                  </td>
                  <td className="r" style={{ whiteSpace: "nowrap" }}>
                    <Link className="btn btn-ghost btn-sm" href={`/runs/${r.runId}`}>
                      Replay
                    </Link>
                    <Link className="btn btn-ghost btn-sm" href={`/runs/${r.runId}/report`}>
                      Report
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
