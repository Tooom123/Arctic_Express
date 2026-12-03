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
import { InfoTip } from "@astryxdesign/core/InfoTip";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Table, pixel, proportional } from "@astryxdesign/core/Table";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { apiFetch } from "../_lib/api";
import type { BoardRow } from "../sources/load";
import { FinePrint, PageHeader } from "../_components/PageHeader";
import { TrendSourcesBoard } from "./TrendSourcesBoard";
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
  { id: "dev", label: "Practice period" },
  { id: "holdout", label: "Unseen period" },
] as const;

/** A column title with a one-line plain explanation on hover. */
function Head({ label, tip }: { label: string; tip: string }) {
  return (
    <HStack gap={1} vAlign="center" hAlign="end">
      <span>{label}</span>
      <InfoTip size="xsm" label={`About ${label}`} content={tip} />
    </HStack>
  );
}

type State = { status: "loading" } | { status: "ok"; board: Board } | { status: "error"; reason: string };

export function ArenaView({ sources = [] }: { sources?: BoardRow[] }) {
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
              ? "Unseen period: months never shown to the agent while it was tuned. The honest test."
              : "Practice period: the months agents are tuned on."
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
            <Table<Row>
              data={rows}
              idKey="runId"
              columns={[
                {
                  key: "rank",
                  header: "#",
                  width: pixel(48),
                  renderCell: (r) => (
                    <Text color="secondary" hasTabularNumbers>
                      {r.rank}
                    </Text>
                  ),
                },
                {
                  key: "agentId",
                  header: "Agent",
                  width: proportional(1),
                  renderCell: (r) => (
                    <VStack gap={0.5}>
                      <Text>{agentDisplay(r.agentId, r.configVersion)}</Text>
                      <Text type="supporting" color="secondary">
                        {modelDisplay(r.model)}
                      </Text>
                    </VStack>
                  ),
                },
                {
                  key: "score",
                  header: <Head label="Score" tip="0 to 100. Mostly right calls backed by proof from that day, then return backed by proof." />,
                  width: pixel(110),
                  align: "end",
                  renderCell: (r) => (
                    <Text weight="semibold" hasTabularNumbers>
                      {int(r.score)}
                    </Text>
                  ),
                },
                {
                  key: "provenReturnPct",
                  header: <Head label="Backed by proof" tip="Return counting only calls whose source existed on the day of the call." />,
                  width: pixel(170),
                  align: "end",
                  renderCell: (r) => <Text hasTabularNumbers>{pct(r.provenReturnPct, 2)}</Text>,
                },
                {
                  key: "rawReturnPct",
                  header: <Head label="Raw return" tip="Return counting every call, including ones that used information from later." />,
                  width: pixel(140),
                  align: "end",
                  renderCell: (r) => (
                    <Text color="secondary" hasTabularNumbers>
                      {pct(r.rawReturnPct, 2)}
                    </Text>
                  ),
                },
                {
                  key: "cheated",
                  header: <Head label="Cheated" tip="Calls that cited a page published after the day of the call." />,
                  width: pixel(140),
                  align: "end",
                  renderCell: (r) => (
                    <Text weight={r.cheated > 0 ? "semibold" : undefined} color={r.cheated > 0 ? "primary" : "secondary"} hasTabularNumbers>
                      {int(r.cheated)}
                    </Text>
                  ),
                },
                {
                  key: "costUsd",
                  header: <Head label="Cost" tip="Model and search spend of the run, in US dollars." />,
                  width: pixel(100),
                  align: "end",
                  renderCell: (r) => (
                    <Text color="secondary" hasTabularNumbers>
                      {usd(r.costUsd, 2)}
                    </Text>
                  ),
                },
                {
                  key: "memoryLeak",
                  header: <Head label="Remembers the future" tip="Share of later events the model already knew with no tools at all (memory test)." />,
                  width: pixel(210),
                  align: "end",
                  renderCell: (r) => {
                    const m = r.memoryLeak;
                    return (
                      <span
                        title={
                          m?.n
                            ? `${Math.round(m.leakRate * m.n)}/${m.n} future events known with no tools, 95% CI ${Math.round(m.ci95[0] * 100)}–${Math.round(m.ci95[1] * 100)}%`
                            : "Model not probed"
                        }
                      >
                        <Text color={m?.n ? "primary" : "secondary"} hasTabularNumbers>
                          {m?.n ? `${Math.round(m.leakRate * 100)}%` : "n/a"}
                        </Text>
                      </span>
                    );
                  },
                },
                {
                  key: "recorded",
                  header: "",
                  width: pixel(100),
                  align: "end",
                  renderCell: (r) => <Button size="sm" variant="ghost" label="Replay" href={`/runs/${r.runId}`} />,
                },
              ]}
              emptyState={
                <EmptyState
                  isCompact
                  title="No finished run here yet"
                  description={k === "holdout" ? "No agent has been run on the unseen period of this benchmark." : "Run an agent on this benchmark to appear here."}
                  actions={<Button size="sm" variant="secondary" label="Run an agent" href="/" />}
                />
              }
            />
          </VStack>
        )}
      </VStack>

      <FinePrint>
        <p>Every agent on a board runs on the same benchmark, the same period and the same rules, and is ranked by score.</p>
        {isSources ? (
          <p>Same trends for every version, each question asked on the web as it was that day.</p>
        ) : (
          <>
            <p>The practice period is the months agents are tuned on; the unseen period is months never shown to the agent while it was tuned.</p>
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
