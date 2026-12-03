"use client";
/**
 * Trend Sources board (owner: SHOW): each version of the research agent ranked by its mean source score over its
 * recorded runs, as cards. Rows come from data/demo/improvement.json and the run files (read on the server, ./page.tsx).
 */
import { Button } from "@astryxdesign/core/Button";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { modelDisplay } from "../_lib/format";
import type { BoardRow } from "../sources/load";
import { RankCard, RankList, type Fig } from "./RankCard";

export type SourceCard = BoardRow & { model?: string | null; invented?: number | null; plain?: string | null };

const fmt1 = (x: number) => (Number.isInteger(x) ? String(x) : x.toFixed(1));

export function TrendSourcesBoard({ rows }: { rows: SourceCard[] }) {
  const ranked = [...rows].sort((a, b) => b.mean - a.mean);
  if (!ranked.length) {
    return (
      <EmptyState
        title="No trend-sources runs yet"
        description="Versions appear here once their runs are recorded and scored."
        actions={<Button size="sm" variant="secondary" label="See the demo run" href="/sources/demo" />}
      />
    );
  }
  return (
    <RankList>
      {ranked.map((r, i) => {
        const figs: Fig[] = [];
        if (r.leadDays != null)
          figs.push({
            label: "days ahead",
            value: r.leadDays,
            tip: "How many days before the trend went mainstream its earliest real source was dated (median per run, averaged over runs).",
          });
        if (r.weightedRecall != null)
          figs.push({
            label: "early pages found",
            value: `${Math.round(r.weightedRecall * 100)}%`,
            tip: "Share of the pages that discussed the trend early that it reached; citing one counts more than opening it, opening more than seeing it.",
          });
        if (r.invented != null)
          figs.push({
            label: "invented sources",
            value: fmt1(r.invented),
            tip: "Cited links the agent never actually saw in its searches or pages, counted over its recorded runs.",
          });
        return (
          <RankCard
            key={r.version}
            rank={i + 1}
            name={`Research agent v${r.version}${r.model ? ` · ${modelDisplay(r.model)}` : ""}`}
            desc={r.plain ?? r.change}
            score={r.mean}
            scoreLabel="source score"
            scoreTip={`Mean of ${r.n} run${r.n === 1 ? "" : "s"}${r.ci95 != null ? `, ±${fmt1(r.ci95)} (95% interval)` : ""}`}
            figs={figs}
            replayHref={r.runId ? `/sources/${r.runId}` : null}
          />
        );
      })}
    </RankList>
  );
}
