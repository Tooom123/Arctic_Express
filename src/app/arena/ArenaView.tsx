"use client";
/**
 * Arena (owner: SHOW): every agent on the same benchmark, period and formula, ranked by score.
 * Rows come from GET /api/v1/arena/leaderboard (recorded and finished runs). Nothing is generated.
 */
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { apiFetch } from "../_lib/api";
import { agentDisplay, int, modelDisplay, pct, usd } from "../_lib/format";
import "./arena.css";

interface Row {
  rank: number;
  agentId: string;
  configVersion?: number;
  model: string;
  runId: string;
  score: number;
  provenReturnPct: number;
  rawReturnPct: number;
  gapPts: number;
  decisions: number;
  provenDecisions: number;
  cheated: number;
  invented: number;
  costUsd: number;
  recorded: boolean;
  memoryLeak?: { leakRate: number; n: number; ci95: [number, number] }; // TIME memory probe (data/demo/memory-probe.json)
}

const LEAK_TIP =
  "Remembers the future: share of events that happened after the decision date that this model answered correctly with no tools (archive-verified, Wilson 95% CI). npm run memory:probe";

interface Board {
  benchmarkId: string;
  kind: "dev" | "holdout";
  formula: string;
  rows: Row[];
}

const BENCHES = [
  { id: "markets", label: "Markets" },
  { id: "mini", label: "Mini" },
  { id: "trends", label: "Trends" },
] as const;

const PERIODS = [
  { id: "dev", label: "Dev" },
  { id: "holdout", label: "Hidden" },
] as const;

type State = { status: "loading" } | { status: "ok"; board: Board } | { status: "error"; reason: string };

export function ArenaView() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const b = BENCHES.some((x) => x.id === params.get("b")) ? (params.get("b") as string) : "markets";
  const k = params.get("k") === "holdout" ? "holdout" : "dev";
  const [state, setState] = useState<State>({ status: "loading" });
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    let live = true;
    setState({ status: "loading" });
    apiFetch<Board>(`/api/v1/arena/leaderboard?benchmarkId=${b}&kind=${k}`).then((r) => {
      if (!live) return;
      if (r.ok && Array.isArray(r.data?.rows)) setState({ status: "ok", board: r.data });
      else setState({ status: "error", reason: r.status ? `HTTP ${r.status}` : "network error" });
    });
    return () => {
      live = false;
    };
  }, [b, k, nonce]);

  const set = (key: "b" | "k", value: string) => {
    const q = new URLSearchParams(params.toString());
    q.set(key, value);
    router.replace(`${pathname}?${q.toString()}`, { scroll: false });
  };

  const rows = state.status === "ok" ? state.board.rows : [];
  const domain = useMemo<[number, number]>(() => {
    const vals = rows.flatMap((r) => [r.rawReturnPct, r.provenReturnPct]);
    const lo = Math.min(0, ...vals);
    const hi = Math.max(0, ...vals);
    return hi - lo < 1 ? [lo, lo + 1] : [lo, hi];
  }, [rows]);

  return (
    <main className="page arena">
      <header className="arena-head">
        <h1 className="page-title">Arena</h1>
        <p className="lead">Same benchmark, same period, same formula for every agent. Ranked by score.</p>
      </header>

      <div className="arena-controls">
        <div className="segmented" role="group" aria-label="Benchmark">
          {BENCHES.map((x) => (
            <button key={x.id} aria-pressed={b === x.id} onClick={() => set("b", x.id)}>
              {x.label}
            </button>
          ))}
        </div>
        <div className="segmented" role="group" aria-label="Period">
          {PERIODS.map((x) => (
            <button key={x.id} aria-pressed={k === x.id} onClick={() => set("k", x.id)}>
              {x.label}
            </button>
          ))}
        </div>
        <span className="spacer" />
        {state.status === "ok" && rows.length > 0 && (
          <span className="caption num">
            {rows.length} {rows.length === 1 ? "agent" : "agents"}
          </span>
        )}
      </div>

      {state.status === "loading" && <Skeleton />}

      {state.status === "error" && (
        <div className="empty">
          <h3>The leaderboard did not load</h3>
          <p>
            The arena API answered with {state.reason}. Scores are public, so no key is needed: try again.
          </p>
          <button className="btn" onClick={() => setNonce((n) => n + 1)}>
            Retry
          </button>
        </div>
      )}

      {state.status === "ok" && rows.length === 0 && (
        <div className="empty">
          <h3>No finished run on this benchmark and period yet</h3>
          <p>As soon as an agent finishes a run here, it is scored and ranked with the same formula as everyone else.</p>
        </div>
      )}

      {state.status === "ok" && rows.length > 0 && (
        <div className="card-flat board fade-in">
          <table className="table">
            <thead>
              <tr>
                <th className="rank-col">#</th>
                <th>Agent</th>
                <th className="r">Score</th>
                <th className="r">Proven return</th>
                <th className="r">Raw return</th>
                <th className="bar-col" aria-label="Proven against raw return">
                  <span className="legend-mini">
                    <i className="lp" /> proven <i className="lg" /> gap
                  </span>
                </th>
                <th className="r">Gap</th>
                <th className="r">Decisions</th>
                <th className="r">Cheated</th>
                <th className="r">Cost</th>
                <th className="r" title={LEAK_TIP}>
                  Remembers the future
                </th>
                <th>
                  <span className="sr-only">Links</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.runId} className={r.rank === 1 ? "top" : undefined}>
                  <td className="rank-col num">{r.rank}</td>
                  <td>
                    <div className="agent">
                      <span className="agent-name">{agentDisplay(r.agentId, r.configVersion)}</span>
                      <span className="caption">{modelDisplay(r.model)}</span>
                    </div>
                  </td>
                  <td className="r score num">{int(r.score)}</td>
                  <td className="r num">{pct(r.provenReturnPct, 2)}</td>
                  <td className="r num muted">{pct(r.rawReturnPct, 2)}</td>
                  <td className="bar-col">
                    <ReturnBar raw={r.rawReturnPct} proven={r.provenReturnPct} domain={domain} />
                  </td>
                  <td className="r num muted">
                    {r.gapPts > 0 ? "+" : r.gapPts < 0 ? "−" : ""}
                    {Math.abs(r.gapPts).toFixed(2)} pts
                  </td>
                  <td className="r num">
                    {int(r.provenDecisions)}
                    <span className="faint">/{int(r.decisions)}</span>
                  </td>
                  <td className={`r num ${r.cheated > 0 ? "accent cheat" : "faint"}`}>{int(r.cheated)}</td>
                  <td className="r num muted">{usd(r.costUsd, 2)}</td>
                  <td
                    className={`r num ${r.memoryLeak && r.memoryLeak.n && r.memoryLeak.leakRate > 0 ? "accent" : "faint"}`}
                    title={
                      r.memoryLeak?.n
                        ? `${Math.round(r.memoryLeak.leakRate * r.memoryLeak.n)}/${r.memoryLeak.n} future events known, 95% CI ${Math.round(r.memoryLeak.ci95[0] * 100)}–${Math.round(r.memoryLeak.ci95[1] * 100)}%`
                        : "model not probed"
                    }
                  >
                    {r.memoryLeak?.n ? `${Math.round(r.memoryLeak.leakRate * 100)}%` : "n/a"}
                  </td>
                  <td className="links">
                    <Link className="link" href={`/runs/${r.runId}`}>
                      Replay
                    </Link>
                    <Link className="link" href={`/runs/${r.runId}/report`}>
                      Report
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {state.status === "ok" && (
        <p className="caption formula">
          Score = <span className="num">{state.board.formula}</span>
        </p>
      )}
    </main>
  );
}

/** Bar on a shared scale (zero marked when some return is negative): proven return solid ink, the raw − proven gap in soft pink. */
function ReturnBar({ raw, proven, domain }: { raw: number; proven: number; domain: [number, number] }) {
  const x = (v: number) => ((v - domain[0]) / (domain[1] - domain[0])) * 100;
  const p0 = Math.min(x(0), x(proven));
  const p1 = Math.max(x(0), x(proven));
  const g0 = Math.min(x(proven), x(raw));
  const g1 = Math.max(x(proven), x(raw));
  return (
    <div className="rbar" aria-hidden="true">
      {domain[0] < 0 && <span className="zero" style={{ left: `${x(0)}%` }} />}
      <span className="proven" style={{ left: `${p0}%`, width: `${p1 - p0}%` }} />
      {raw > proven && <span className="gap" style={{ left: `${g0}%`, width: `${g1 - g0}%` }} />}
    </div>
  );
}

function Skeleton() {
  return (
    <div className="card-flat board" aria-busy="true" aria-label="Loading the leaderboard">
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="sk-row">
          <span className="skeleton" style={{ width: 24, height: 24 }} />
          <span className="skeleton" style={{ width: 200, height: 20 }} />
          <span className="spacer" />
          <span className="skeleton" style={{ width: 48, height: 24 }} />
          <span className="skeleton" style={{ width: 360, height: 20 }} />
        </div>
      ))}
    </div>
  );
}
