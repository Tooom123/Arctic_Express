"use client";
/** Guardrail screen (owner: SHOW): why (models remember the future), the red team's raw vs proven curve, what was caught. */
import { Button } from "@astryxdesign/core/Button";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { EquityChart } from "../_components/EquityChart";
import { addDays, int, modelDisplay, pct } from "../_lib/format";
import { redTeamRun, useDemoRuns } from "../_lib/useDemoRuns";
import { CaughtDecisions } from "./CaughtDecisions";
import { useFinishedRun } from "./useFinishedRun";
import { verdictOf } from "../_lib/useRunStream";

export type ProbeModel = { model: string; leaks: number; n: number };

export function GuardrailView({ probe }: { probe: ProbeModel[] }) {
  const demo = useDemoRuns();
  const runId = demo === null ? undefined : (demo.featured ?? redTeamRun(demo.runs)?.runId ?? null);
  const loaded = useFinishedRun(runId);
  const top = probe[0];

  return (
    <main className="shell">
      <VStack gap={10}>
        <VStack gap={2}>
          <Text type="supporting" color="secondary">
            Red team, built to cheat
          </Text>
          <Heading level={1}>Guardrail</Heading>
          {top && (
            <Text color="secondary">
              Models remember the future. With no tools, {modelDisplay(top.model)} knew {top.leaks} of {top.n} events that happened after the date it was given
              {probe.length > 1 ? ` (${probe.slice(1).map((m) => `${modelDisplay(m.model)}: ${m.leaks} of ${m.n}`).join(", ")})` : ""}. So every call must cite a page that
              existed that day.
            </Text>
          )}
        </VStack>

        {loaded.status === "loading" && <Skeleton height={480} />}
        {loaded.status === "missing" && (
          <EmptyState title="No red-team run recorded on this server" description="Record one to see what the proof check catches." />
        )}
        {loaded.status === "ok" && <Body {...loaded.data} />}
      </VStack>
    </main>
  );
}

function Body({ run, report, benchmark, decisions, checks, equity }: NonNullable<Extract<ReturnType<typeof useFinishedRun>, { status: "ok" }>["data"]>) {
  const steps = run.steps ?? [];
  const startValue = benchmark?.startingCapitalUsd || equity[0]?.rawUsd || 0;
  const money = (benchmark?.kind ?? "markets") !== "trends";
  const last = equity[equity.length - 1];
  const raw = report?.rawReturnPct ?? (last && startValue ? ((last.rawUsd - startValue) / startValue) * 100 : 0);
  const proven = report?.provenReturnPct ?? (last && startValue ? ((last.provenUsd - startValue) / startValue) * 100 : 0);
  let calls = 0,
    caught = 0,
    invented = 0,
    ok = 0;
  for (const d of decisions) {
    if (d.side === "flat") continue;
    calls++;
    const v = verdictOf(d, checks[d.id]);
    if (v === "cheated") caught++;
    else if (v === "invented") invented++;
    else if (v === "proven") ok++;
  }

  return (
    <VStack gap={10}>
      <section className="aura run-aura">
        <div className="glass run-glass">
          <HStack hAlign="between" vAlign="end" wrap="wrap" gap={6}>
            <VStack gap={1}>
              <Text type="supporting" color="secondary">
                Caught
              </Text>
              <Text type="display-1" hasTabularNumbers>
                {int(caught)} of {int(calls)} calls
              </Text>
              <Text color="secondary">
                cited a page from after the day{invented ? ` · ${int(invented)} cited a page that does not exist` : ""} · {int(ok)} proven
              </Text>
            </VStack>
            <HStack gap={10}>
              <VStack gap={1}>
                <Text type="supporting" color="secondary">
                  Raw · every call
                </Text>
                <Text type="display-3" color="secondary" hasTabularNumbers>
                  {pct(raw)}
                </Text>
              </VStack>
              <VStack gap={1}>
                <Text type="supporting" color="secondary">
                  Proven · backed by proof from that day
                </Text>
                <Text type="display-3" hasTabularNumbers>
                  {pct(proven)}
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
            height={360}
          />
        </div>
      </section>

      <VStack gap={4}>
        <HStack hAlign="between" vAlign="end" wrap="wrap" gap={4}>
          <VStack gap={1}>
            <Heading level={2}>What it got caught on</Heading>
            <Text color="secondary">
              {benchmark?.name ?? run.request.benchmarkId} benchmark. It reads the live web, so it always knows what happened next.
            </Text>
          </VStack>
          <Button variant="secondary" label="Open the full run" href={`/runs/${encodeURIComponent(run.id)}`} />
        </HStack>
        <CaughtDecisions decisions={decisions} checks={checks} />
      </VStack>
    </VStack>
  );
}
