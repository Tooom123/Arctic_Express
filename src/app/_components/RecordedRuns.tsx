"use client";
/** Real runs recorded by the harness (owner: SHOW). GET /api/v1/demo/runs — every number comes from a recorded run. */
import Link from "next/link";
import { useEffect, useState } from "react";
import { getDemoRuns, type RecordedSummary } from "../_lib/api";
import { pct } from "../_lib/format";

function agentName(r: RecordedSummary): string {
  if (r.agentLabel === "time-traveller") return "time-traveller (deliberate cheater)";
  if (r.agentId === "baseline") return "baseline (keywords, no LLM)";
  const v = r.configVersion ? ` v${r.configVersion}` : "";
  // account-scoped ids (agent_<account>_<suffix>) are long and say nothing on stage
  return /^agent_[0-9a-f]{8,}_/.test(r.agentId) ? `hosted agent${v}` : `${r.agentLabel}${v}`;
}

export function RecordedRuns() {
  const [runs, setRuns] = useState<RecordedSummary[] | null>(null);
  const [featured, setFeatured] = useState<string | null>(null);
  useEffect(() => {
    void getDemoRuns().then((r) => {
      if (r.ok) {
        setRuns(r.data.runs);
        setFeatured(r.data.featured);
      } else setRuns([]);
    });
  }, []);
  if (!runs?.length) return null;
  return (
    <section style={{ marginTop: 48 }}>
      <div className="row" style={{ alignItems: "baseline", marginBottom: 14 }}>
        <h2 style={{ margin: 0 }}>Recorded runs</h2>
        <span className="muted">real runs on the Keenable Time Machine, replayed event by event</span>
      </div>
      <div className="card" style={{ padding: 0, overflowX: "auto" }}>
        <table className="table">
          <thead>
            <tr>
              <th>Benchmark</th>
              <th>Period</th>
              <th>Agent</th>
              <th>Model</th>
              <th className="r">Raw</th>
              <th className="r">Proven</th>
              <th className="r">Market</th>
              <th className="r">Cheated</th>
              <th className="r">Score</th>
              <th className="r">Tool calls</th>
              <th className="r">Cost</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {runs.map((r) => (
              <tr key={r.runId} style={r.runId === featured ? { background: "var(--proven-dim)" } : undefined}>
                <td>
                  <b>{r.benchmarkId}</b>
                </td>
                <td className="muted">{r.kind === "holdout" ? "hidden" : "dev"}</td>
                <td title={r.agentId}>{agentName(r)}</td>
                <td className="mono faint">{r.model ?? "—"}</td>
                <td className="r num">{r.rawReturnPct === undefined ? "—" : pct(r.rawReturnPct)}</td>
                <td className="r num proven">{r.provenReturnPct === undefined ? "—" : pct(r.provenReturnPct)}</td>
                <td className="r num muted">{r.marketReturnPct === undefined || r.benchmarkId === "trends" ? "—" : pct(r.marketReturnPct)}</td>
                <td className="r num" style={r.cheated ? { color: "var(--future)", fontWeight: 800 } : undefined}>
                  {r.cheated ?? "—"}
                </td>
                <td className="r num">{r.score ?? "—"}</td>
                <td className="r num">{r.toolCalls ?? "—"}</td>
                <td className="r num muted">{r.costUsd === undefined ? "—" : `$${r.costUsd.toFixed(2)}`}</td>
                <td className="r" style={{ whiteSpace: "nowrap" }}>
                  <Link className="btn small" href={`/runs/${r.runId}`}>
                    Replay
                  </Link>{" "}
                  <Link className="btn small" href={`/runs/${r.runId}/report`}>
                    Report
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
