"use client";
/**
 * Arena (owner: SHOW): every agent on the same benchmark, period and formula, ranked by score.
 * Rows come from GET /api/v1/arena/leaderboard (recorded and finished runs). Nothing is generated.
 */
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@astryxdesign/core/Button";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Table, pixel, proportional } from "@astryxdesign/core/Table";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { apiFetch } from "../_lib/api";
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

  return (
    <main className="shell">
      <VStack gap={8}>
        <HStack hAlign="between" vAlign="end" wrap="wrap" gap={4}>
          <VStack gap={1}>
            <Text type="supporting" color="secondary">
              Same period, same formula, ranked by score.
            </Text>
            <Heading level={1}>Arena</Heading>
          </VStack>
          <HStack gap={3} wrap="wrap">
            <SegmentedControl label="Benchmark" value={b} onChange={(v) => set("b", v)}>
              {BENCHES.map((x) => (
                <SegmentedControlItem key={x.id} value={x.id} label={x.label} />
              ))}
            </SegmentedControl>
            <SegmentedControl label="Period" value={k} onChange={(v) => set("k", v)}>
              {PERIODS.map((x) => (
                <SegmentedControlItem key={x.id} value={x.id} label={x.label} />
              ))}
            </SegmentedControl>
          </HStack>
        </HStack>

        {state.status === "loading" && (
          <VStack gap={3} aria-busy="true">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} height={40} index={i} />
            ))}
          </VStack>
        )}

        {state.status === "error" && (
          <EmptyState
            title="Leaderboard did not load"
            description={state.reason}
            actions={<Button label="Retry" onClick={() => setNonce((n) => n + 1)} />}
          />
        )}

        {state.status === "ok" && (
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
                  header: "Score",
                  width: pixel(90),
                  align: "end",
                  renderCell: (r) => (
                    <Text weight="semibold" hasTabularNumbers>
                      {int(r.score)}
                    </Text>
                  ),
                },
                {
                  key: "provenReturnPct",
                  header: "Proven",
                  width: pixel(100),
                  align: "end",
                  renderCell: (r) => <Text hasTabularNumbers>{pct(r.provenReturnPct, 2)}</Text>,
                },
                {
                  key: "rawReturnPct",
                  header: "Raw",
                  width: pixel(100),
                  align: "end",
                  renderCell: (r) => (
                    <Text color="secondary" hasTabularNumbers>
                      {pct(r.rawReturnPct, 2)}
                    </Text>
                  ),
                },
                {
                  key: "cheated",
                  header: "From the future",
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
                  header: "Cost",
                  width: pixel(90),
                  align: "end",
                  renderCell: (r) => (
                    <Text color="secondary" hasTabularNumbers>
                      {usd(r.costUsd, 2)}
                    </Text>
                  ),
                },
                {
                  key: "memoryLeak",
                  header: "Remembers the future",
                  width: pixel(170),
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
              emptyState={<EmptyState isCompact title="No finished run here yet" />}
            />
            {rows.length > 0 && (
              <Text type="supporting" color="secondary">
                Score = <span className="mono">{state.board.formula}</span>
              </Text>
            )}
          </VStack>
        )}
      </VStack>
    </main>
  );
}
