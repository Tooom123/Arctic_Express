/** Hidden-period climax (owner: SHOW): v1 vs the best version, each played once on a period never seen in tuning. */
import Link from "next/link";
import type { EquityPoint } from "@/contracts/types";
import { shortDate } from "../../_lib/format";
import { signed, signedPct } from "./Lineage";
import { ReturnChart, type ChartSeries } from "./ReturnChart";

export interface HoldoutSide {
  version: number;
  runId: string;
  provenPct: number;
  score: number;
  marketPct?: number;
  cheated?: number;
  equity?: EquityPoint[];
  period?: { from: string; to: string };
}

function Side({ s, role }: { s: HoldoutSide; role: string }) {
  return (
    <div className="ap-side">
      <div className="eyebrow">
        v{s.version} · {role}
      </div>
      <div className="ap-huge num">{signedPct(s.provenPct, 2)}</div>
      <div className="small muted">Proven return · score {s.score}</div>
      {!!s.cheated && (
        <div className="small accent">
          {s.cheated} decision{s.cheated > 1 ? "s" : ""} used the future, excluded from the proven return
        </div>
      )}
      <Link className="link small" href={`/runs/${encodeURIComponent(s.runId)}/report`}>
        Hidden-period report →
      </Link>
    </div>
  );
}

export function HiddenPeriod({
  before,
  after,
  devDelta,
  pendingCopy,
}: {
  before?: HoldoutSide;
  after?: HoldoutSide;
  devDelta?: { provenPts: number; version: number }; // best vs v1 on the dev period (proven return points)
  pendingCopy?: string;
}) {
  const period = before?.period ?? after?.period;
  const same = !!before && !!after && before.runId === after.runId;
  const market = before?.marketPct ?? after?.marketPct;

  const head = (
    <div className="card-head">
      <h3>Hidden period</h3>
      <span className="spacer" />
      <span>
        Played once per version, never seen during tuning{period ? ` · ${shortDate(period.from)} → ${shortDate(period.to)}` : ""}
      </span>
    </div>
  );

  if (!before) {
    return (
      <div className="card ap-hidden">
        {head}
        <p className="muted">{pendingCopy ?? "Not played for this session."}</p>
      </div>
    );
  }

  if (same || !after) {
    return (
      <div className="card ap-hidden">
        {head}
        <div className="ap-versus single">
          <Side s={before} role={same ? "the best version is still v1" : "before"} />
          <div className="ap-verdict">
            <p className="ap-verdict-title">{same ? "No version beat v1 on the dev period" : "Waiting for the best version"}</p>
            <p className="muted">
              {same
                ? "No patch gained more than a point, so v1 stays the best version. It was played on the hidden period once, as is."
                : (pendingCopy ?? "The best version plays the hidden period next, once.")}
            </p>
            {typeof market === "number" && <p className="small faint">Buy and hold over the same weeks: {signedPct(market, 2)}</p>}
          </div>
        </div>
      </div>
    );
  }

  const delta = after.provenPct - before.provenPct;
  const scoreDelta = after.score - before.score;
  const held = delta > 0;
  const series: ChartSeries[] = [];
  if (market !== undefined && before.equity?.some((p) => typeof p.marketUsd === "number"))
    series.push({ key: "m", cls: "line-market", label: "Buy and hold", points: before.equity.filter((p) => typeof p.marketUsd === "number").map((p) => ({ simDate: p.simDate, value: p.marketUsd as number })) });
  if (before.equity?.length) series.push({ key: "b", cls: "line-raw", label: `v${before.version}`, points: before.equity.map((p) => ({ simDate: p.simDate, value: p.provenUsd })) });
  if (after.equity?.length) series.push({ key: "a", cls: "line-proven", label: `v${after.version}`, points: after.equity.map((p) => ({ simDate: p.simDate, value: p.provenUsd })) });

  return (
    <div className="card ap-hidden">
      {head}
      <div className="ap-versus">
        <Side s={before} role="before" />
        <div className="ap-delta-col">
          <div className="ap-delta-big num">{signed(delta, 2)} pts</div>
          <div className="small muted">
            proven return, v{after.version} vs v{before.version}
          </div>
          <div className="small muted num">
            score {signed(scoreDelta)}
          </div>
        </div>
        <Side s={after} role="after tuning" />
      </div>

      <div className="ap-verdict-row">
        <p className="ap-verdict-title">{held ? "The gain held on weeks the agent never saw." : "The hidden period caught it: dev gains did not transfer."}</p>
        <p className="muted">
          {devDelta
            ? `On the dev period v${devDelta.version} was ${signed(devDelta.provenPts, 1)} pts of proven return ahead of v${before.version}. On the hidden period it is ${signed(delta, 1)} pts.`
            : `v${after.version} is the version with the best dev score; this is its only pass on the hidden period.`}
          {typeof market === "number" ? ` Buy and hold over the same weeks: ${signedPct(market, 2)}.` : ""}
        </p>
      </div>

      {series.length > 1 && (
        <div className="ap-chart">
          <div className="legend">
            <span>
              <i /> v{after.version} proven
            </span>
            <span>
              <i className="raw" /> v{before.version} proven
            </span>
            {series.some((s) => s.key === "m") && (
              <span>
                <i className="market" /> Buy and hold
              </span>
            )}
          </div>
          <ReturnChart series={series} height={260} />
        </div>
      )}
    </div>
  );
}
