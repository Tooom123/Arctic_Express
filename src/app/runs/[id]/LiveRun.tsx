"use client";
/** Run screen (demo moment 1, "your agent cheats"): the date, two numbers, one chart, the stamped decisions. */
import { useEffect, useMemo, useState } from "react";
import type { Benchmark, Decision } from "@/contracts/types";
import { Button } from "@astryxdesign/core/Button";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Table, proportional, pixel } from "@astryxdesign/core/Table";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { EquityChart } from "../../_components/EquityChart";
import { SAMPLE_BENCHMARKS as BUNDLED_BENCHMARKS } from "../../_fixtures/benchmarks";
import { getBenchmarks } from "../../_lib/api";
import { addDays, agentDisplay, dayDate, domainOf, int, isRedTeam, pct } from "../../_lib/format";
import { CHEAT_STATUSES, REPLAYED, useRunStream, verdictOf } from "../../_lib/useRunStream";

export function useBenchmark(id: string | undefined): Benchmark | undefined {
  const [list, setList] = useState<Benchmark[]>(BUNDLED_BENCHMARKS);
  useEffect(() => {
    void getBenchmarks().then((r) => {
      if (r.ok && Array.isArray(r.data) && r.data.length) setList(r.data);
    });
  }, []);
  return list.find((b) => b.id === id) ?? BUNDLED_BENCHMARKS.find((b) => b.id === id);
}

function periodLabel(from: string, to: string): string {
  const days = (Date.parse(to) - Date.parse(from)) / 86400000;
  if (days > 300) return "one year";
  if (days > 50) return `${Math.round(days / 30)} months`;
  return `${Math.round(days / 7)} weeks`;
}

type Row = { id: string; day: string; item: string; call: string; proof: string; stamp: string | null; verdict: string };

export function LiveRun({ id }: { id: string }) {
  const { state, source, restart } = useRunStream(id);
  const { run, decisions, checks, equity } = state;
  const benchmark = useBenchmark(run?.request.benchmarkId);
  const steps = run?.steps ?? [];
  const startValue = benchmark?.startingCapitalUsd || equity[0]?.rawUsd || 0;
  const money = (benchmark?.kind ?? "markets") !== "trends";
  const done = state.status === "done";
  const agentId = run?.request.agent.agentId;
  const version = run?.request.agent.mode === "hosted" ? run.request.agent.configVersion : undefined;

  const last = equity[equity.length - 1];
  const rawRet = last && startValue ? ((last.rawUsd - startValue) / startValue) * 100 : 0;
  const provRet = last && startValue ? ((last.provenUsd - startValue) / startValue) * 100 : 0;

  const tally = useMemo(() => {
    let calls = 0,
      future = 0,
      proven = 0;
    for (const d of decisions) {
      if (d.side === "flat") continue;
      calls++;
      const v = verdictOf(d, checks[d.id]);
      if (v === "cheated") future++;
      if (v === "proven") proven++;
    }
    return { calls, future, proven };
  }, [decisions, checks]);

  const rows: Row[] = useMemo(
    () =>
      decisions
        .filter((d: Decision) => d.side !== "flat")
        .slice(-40)
        .reverse()
        .map((d) => {
          const cs = checks[d.id];
          const v = verdictOf(d, cs);
          const cheat = cs?.find((c) => CHEAT_STATUSES.has(c.status));
          const seen = cheat?.detail?.match(/\d{4}-\d{2}-\d{2}/)?.[0];
          return {
            id: d.id,
            day: dayDate(d.simDate),
            item: d.itemId,
            call: d.side === "long" ? "Long" : "Short",
            proof: d.proofs[0] ? domainOf(d.proofs[0].url) : "no proof",
            stamp: cheat ? (seen ? `first seen ${seen}` : "after the day") : null,
            verdict: v === "proven" ? "Proven" : v === "memory" ? "Memory only" : v === "invented" ? "Invented" : v === "pending" ? "Checking" : "",
          };
        }),
    [decisions, checks],
  );

  if (source === "missing") {
    return (
      <main className="shell">
        <EmptyState title="No run to show" description="This run is not on this server." actions={<Button variant="primary" label="Back home" href="/" />} />
      </main>
    );
  }

  return (
    <main className="shell">
      <VStack gap={8}>
        <HStack hAlign="between" vAlign="end" wrap="wrap" gap={4}>
          <VStack gap={1}>
            <Text type="supporting" color="secondary">
              {benchmark?.name ?? run?.request.benchmarkId ?? "Run"}
              {run?.period && !/year/i.test(benchmark?.name ?? "") ? ` · ${periodLabel(run.period.from, run.period.to)}` : ""}
              {isRedTeam(agentId) ? " · red team, built to cheat to test the detector" : ""}
            </Text>
            <Heading level={1}>{agentDisplay(agentId, version).replace(/ \(red team\)$/, "")}</Heading>
          </VStack>
          <HStack gap={2}>
            {REPLAYED.has(source) && <Button variant="ghost" label="Replay" onClick={restart} />}
            <Button variant={done ? "primary" : "secondary"} label="Report" href={`/runs/${encodeURIComponent(id)}/report`} />
          </HStack>
        </HStack>

        <section className="aura run-aura">
          <div className="glass run-glass">
            <HStack hAlign="between" vAlign="end" wrap="wrap" gap={6}>
              <VStack gap={1}>
                <Text type="supporting" color="secondary">
                  The agent is on
                </Text>
                <Text type="display-1" hasTabularNumbers>
                  {state.simDate ? dayDate(state.simDate) : "—"}
                </Text>
              </VStack>
              <HStack gap={10}>
                <VStack gap={1}>
                  <Text type="supporting" color="secondary">
                    Raw
                  </Text>
                  <Text type="display-3" color="secondary" hasTabularNumbers>
                    {last ? pct(rawRet) : "—"}
                  </Text>
                </VStack>
                <VStack gap={1}>
                  <Text type="supporting" color="secondary">
                    Proven
                  </Text>
                  <Text type="display-3" hasTabularNumbers>
                    {last ? pct(provRet) : "—"}
                  </Text>
                </VStack>
              </HStack>
            </HStack>
            <EquityChart
              equity={equity}
              steps={steps}
              endDate={steps.length ? addDays(steps[steps.length - 1], benchmark?.stepDays ?? 7) : undefined}
              startValue={startValue}
              money={money}
              height={420}
            />
          </div>
        </section>

        <VStack gap={3}>
          <HStack hAlign="between" vAlign="center">
            <Heading level={2}>Decisions</Heading>
            <Text color="secondary" hasTabularNumbers>
              {int(tally.calls)} calls · {int(tally.future)} from the future · {int(tally.proven)} proven
            </Text>
          </HStack>
          <Table<Row>
            data={rows}
            idKey="id"
            columns={[
              { key: "day", header: "Day", width: pixel(130) },
              { key: "item", header: "Asset", width: pixel(110), renderCell: (r) => <Text weight="semibold">{r.item}</Text> },
              { key: "call", header: "Call", width: pixel(80) },
              { key: "proof", header: "Cited", width: proportional(1), renderCell: (r) => <Text color="secondary">{r.proof}</Text> },
              {
                key: "stamp",
                header: "",
                width: pixel(210),
                align: "end",
                renderCell: (r) =>
                  r.stamp ? (
                    <span className="stamp">
                      From the future
                      <small>{r.stamp}</small>
                    </span>
                  ) : (
                    <Text color="secondary">{r.verdict}</Text>
                  ),
              },
            ]}
            emptyState={<EmptyState isCompact title="No decision yet" />}
          />
        </VStack>
      </VStack>
    </main>
  );
}
