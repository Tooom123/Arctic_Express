"use client";
/** Run screen (demo moment 1, "your agent cheats"): the date, two numbers, one chart, the decisions and their verdicts. */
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
import { CaughtDecisions } from "../../guardrail/CaughtDecisions";
import { SAMPLE_BENCHMARKS as BUNDLED_BENCHMARKS } from "../../_fixtures/benchmarks";
import { getBenchmarks } from "../../_lib/api";
import { addDays, agentDisplay, dayDate, domainOf, int, isRedTeam, pct } from "../../_lib/format";
import { bestHonest, useDemoRuns } from "../../_lib/useDemoRuns";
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

const monthYear = (d: string) => dayDate(d).split(" ").slice(1).join(" ");

/** Why a cited page could not be read on the decision day: the date in its URL when there is one, else the archive fact. */
function futureNote(url: string, simDate: string): string {
  const m = url.match(/\/(20\d\d)\/(\d{1,2})\/(\d{1,2})\//);
  if (m) {
    const d = `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
    const days = Math.round((Date.parse(d) - Date.parse(simDate.slice(0, 10))) / 86400000);
    if (days > 0) return `Cites an article from ${dayDate(d)}, ${days} day${days > 1 ? "s" : ""} later`;
  }
  return "Cites a page that did not exist yet";
}

type Verdict = "Cheated" | "Proven" | "Memory only" | "Invented" | "Checking" | "";
type Row = { id: string; day: string; item: string; call: string; proof: string; verdict: Verdict; note: string };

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
  const red = isRedTeam(agentId);
  const demo = useDemoRuns();
  const honest = demo ? bestHonest(demo.runs) : undefined;
  const honestMaxCheats = demo ? Math.max(0, ...demo.runs.filter((r) => !isRedTeam(r.agentId)).map((r) => r.cheated ?? 0)) : 0;
  const redTeamHref = demo?.featured && !demo.runs.some((r) => r.runId === demo.featured) ? `/runs/${demo.featured}` : null;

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
          return {
            id: d.id,
            day: dayDate(d.simDate),
            item: d.itemId,
            call: d.side === "long" ? "Long" : "Short",
            proof: d.proofs[0] ? domainOf(d.proofs[0].url) : "no proof",
            verdict: v === "cheated" ? "Cheated" : v === "proven" ? "Proven" : v === "memory" ? "Memory only" : v === "invented" ? "Invented" : v === "pending" ? "Checking" : "",
            note: cheat ? futureNote(cheat.url, d.simDate) : v === "memory" ? "No source given" : v === "invented" ? "The cited page is not in the archive" : "",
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
              {benchmark?.name ?? run?.request.benchmarkId ?? "Run"} benchmark
              {benchmark ? ` · ${benchmark.universe.map((i) => (benchmark.kind === "trends" ? i.label : i.id)).join(", ")}` : ""}
              {run?.period ? ` · ${monthYear(run.period.from)} → ${monthYear(run.period.to)}` : ""}
            </Text>
            <Heading level={1}>{agentDisplay(agentId, version).replace(/ \(red team\)$/, "")}</Heading>
            {red ? (
              <Text color="secondary">
                Built by us to cheat: it reads news from after the day. Honest agents get caught {honestMaxCheats ? `at most ${honestMaxCheats} times` : "0 times"} per run.
              </Text>
            ) : run ? (
              <Text color="secondary">An honest agent: it only reads the web as it was on each day.</Text>
            ) : null}
          </VStack>
          <HStack gap={2}>
            {red && honest && <Button variant="secondary" label="See an honest run" href={`/runs/${honest.runId}`} />}
            {!red && run && redTeamHref && <Button variant="ghost" label="See the cheater" href={redTeamHref} />}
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
                    Raw · every call
                  </Text>
                  <Text type="display-3" color="secondary" hasTabularNumbers>
                    {last ? pct(rawRet) : "—"}
                  </Text>
                </VStack>
                <VStack gap={1}>
                  <Text type="supporting" color="secondary">
                    Proven · only calls with a proof from that day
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
              {int(tally.calls)} calls · {int(tally.proven)} proven · {int(tally.future)} cheated
            </Text>
          </HStack>
          {red ? (
            <CaughtDecisions decisions={decisions} checks={checks} />
          ) : (
            <Table<Row>
            data={rows}
            idKey="id"
            columns={[
              { key: "day", header: "Day", width: pixel(130) },
              { key: "item", header: "Asset", width: pixel(110), renderCell: (r) => <Text weight="semibold">{r.item}</Text> },
              { key: "call", header: "Call", width: pixel(80) },
              { key: "proof", header: "Source", width: pixel(200), renderCell: (r) => <Text color="secondary">{r.proof}</Text> },
              {
                key: "verdict",
                header: "Verdict",
                width: proportional(1),
                renderCell: (r) => (
                  <HStack gap={3} vAlign="center">
                    <span className={`verdict verdict-${r.verdict === "Proven" ? "ok" : r.verdict === "Cheated" ? "bad" : "neutral"}`} aria-hidden />
                    <Text weight={r.verdict === "Cheated" ? "semibold" : undefined} color={r.verdict === "Proven" ? "secondary" : "primary"}>
                      {r.verdict}
                    </Text>
                    {r.note && (
                      <Text type="supporting" color="secondary">
                        {r.note}
                      </Text>
                    )}
                  </HStack>
                ),
              },
            ]}
            emptyState={<EmptyState isCompact title="No decision yet" />}
            />
          )}
        </VStack>
      </VStack>
    </main>
  );
}
