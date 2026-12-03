"use client";
/**
 * Arena (owner: SHOW): every agent on the same benchmark, period and formula, ranked by score.
 * Rows come from GET /api/v1/arena/leaderboard (recorded and finished runs). Nothing is generated.
 */
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@astryxdesign/core/Button";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { HStack } from "@astryxdesign/core/HStack";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { VStack } from "@astryxdesign/core/VStack";
import { apiFetch } from "../_lib/api";
import { FinePrint, PageHeader } from "../_components/PageHeader";
import { TrendSourcesBoard, type SourceCard } from "./TrendSourcesBoard";
import { RankCard, RankList, type Fig } from "./RankCard";
import { agentDisplay, int, modelDisplay, pct, usd } from "../_lib/format";

type Row = {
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
};

interface Board {
  benchmarkId: string;
  kind: "dev" | "holdout";
  formula: string;
  rows: Row[];
}

const BENCHES = [
  { id: "trend-sources", label: "Trend Sources" },
  { id: "markets", label: "Markets" },
  { id: "mini", label: "Mini" },
  { id: "trends", label: "Trends" },
] as const;

const PERIODS = [
  { id: "dev", label: "Practice months" },
  { id: "holdout", label: "Unseen months" },
] as const;

type State = { status: "loading" } | { status: "ok"; board: Board } | { status: "error"; reason: string };

export function ArenaView({ sources = [] }: { sources?: SourceCard[] }) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const b = BENCHES.some((x) => x.id === params.get("b")) ? (params.get("b") as string) : "trend-sources";
  const isSources = b === "trend-sources";
  const k = params.get("k") === "holdout" ? "holdout" : "dev";
  const [state, setState] = useState<State>({ status: "loading" });
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    if (isSources) return;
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
  }, [b, k, nonce, isSources]);

  const set = (key: "b" | "k", value: string) => {
    const q = new URLSearchParams(params.toString());
    q.set(key, value);
    router.replace(`${pathname}?${q.toString()}`, { scroll: false });
  };

  const rows = state.status === "ok" ? state.board.rows : [];

  return (
    <main className="shell">
      <PageHeader
        page="Arena"
        title="Every agent, ranked on the same test"
        subtitle={
          isSources
            ? "Each version of the research agent, ranked by how well it found the places a trend was discussed before it broke."
            : k === "holdout"
              ? "Unseen months: never shown to the agent while it was tuned. The honest test."
              : "Practice months: the months agents are tuned on."
        }
        actions={
          <HStack gap={3} wrap="wrap">
            <SegmentedControl label="Benchmark" value={b} onChange={(v) => set("b", v)}>
              {BENCHES.map((x) => (
                <SegmentedControlItem key={x.id} value={x.id} label={x.label} />
              ))}
            </SegmentedControl>
            {isSources ? null : (
              <SegmentedControl label="Period" value={k} onChange={(v) => set("k", v)}>
                {PERIODS.map((x) => (
                  <SegmentedControlItem key={x.id} value={x.id} label={x.label} />
                ))}
              </SegmentedControl>
            )}
          </HStack>
        }
      />
      <VStack gap={10}>
        {isSources && <TrendSourcesBoard rows={sources} />}

        {!isSources && state.status === "loading" && (
          <VStack gap={3} aria-busy="true">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} height={40} index={i} />
            ))}
          </VStack>
        )}

        {!isSources && state.status === "error" && (
          <EmptyState
            title="Leaderboard did not load"
            description={state.reason}
            actions={<Button label="Retry" onClick={() => setNonce((n) => n + 1)} />}
          />
        )}

        {!isSources && state.status === "ok" && (
          <VStack gap={3}>
            {rows.length ? (
              <RankList>
                {rows.map((r) => {
                  const m = r.memoryLeak;
                  const figs: Fig[] = [
                    {
                      label: "return backed by proof",
                      value: pct(r.provenReturnPct, 2),
                      tip: `Return counting only calls whose source existed on the day of the call. Counting every call: ${pct(r.rawReturnPct, 2)}.`,
                    },
                    {
                      label: "used pages from the future",
                      value: int(r.cheated),
                      tip: "Calls that cited a page published after the day of the call.",
                    },
                    { label: "cost of the run", value: usd(r.costUsd, 2), tip: "Model and search spend of the run, in US dollars." },
                  ];
                  if (m?.n)
                    figs.push({
                      label: "remembers the future",
                      value: `${Math.round(m.leakRate * 100)}%`,
                      tip: `${Math.round(m.leakRate * m.n)}/${m.n} later events the model already knew with no tools at all, 95% CI ${Math.round(m.ci95[0] * 100)}–${Math.round(m.ci95[1] * 100)}%.`,
                    });
                  return (
                    <RankCard
                      key={r.runId}
                      rank={r.rank}
                      name={`${agentDisplay(r.agentId, r.configVersion)}${r.model && !r.model.startsWith("none") ? ` · ${modelDisplay(r.model)}` : ""}`}
                      score={r.score}
                      scoreLabel="score"
                      scoreTip="0 to 100. Mostly right calls backed by proof from that day, then return backed by proof."
                      figs={figs}
                      replayHref={`/runs/${r.runId}`}
                    />
                  );
                })}
              </RankList>
            ) : (
              <EmptyState
                isCompact
                title="No finished run here yet"
                description={k === "holdout" ? "No agent has been run on the unseen months of this benchmark." : "Run an agent on this benchmark to appear here."}
                actions={<Button size="sm" variant="secondary" label="Run an agent" href="/" />}
              />
            )}
          </VStack>
        )}
      </VStack>

      <FinePrint>
        <p>Every agent on a board runs on the same benchmark, the same period and the same rules, and is ranked by score.</p>
        {isSources ? (
          <>
            <p>Same trends for every version, each question asked on the web as it was that day.</p>
            <p>
              Source score (0 to 100) = 100 × (0.4 × early pages found + 0.3 × share of valid sources + 0.3 × lead score), where lead
              score = min(1, days ahead / 180). Early pages found weighs each right page by how early it was, and counts citing it
              (0.5) more than opening it (0.3) and opening more than seeing it in search results (0.2). Each card shows the mean over the
              version&apos;s recorded runs; hover the score for the number of runs and the 95% interval.
            </p>
            <p>Days ahead: days between the earliest valid source it cited and the day the trend went mainstream (median per run, averaged over runs).</p>
            <p>Invented sources: cited links the agent never actually saw in its searches or pages, counted over its recorded runs.</p>
          </>
        ) : (
          <>
            <p>Practice months are the months agents are tuned on; unseen months were never shown to the agent while it was tuned (the holdout).</p>
            <p>Return backed by proof counts only calls whose source existed on the day of the call; the raw return (in its tooltip) counts every call.</p>
            {state.status === "ok" && rows.length > 0 ? (
              <p>
                How the score is computed: <span className="mono">{state.board.formula}</span>
              </p>
            ) : null}
          </>
        )}
      </FinePrint>
    </main>
  );
}
