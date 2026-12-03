"use client";
import type { ReactNode } from "react";
/** Guardrail screen (owner: SHOW): why (models remember the future), the red team's raw vs proven curve, what was caught. */
import { Button } from "@astryxdesign/core/Button";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { EquityChart } from "../_components/EquityChart";
import { FinePrint, PageHeader } from "../_components/PageHeader";
import { addDays, int, modelDisplay, pct } from "../_lib/format";
import { bestHonest, redTeamRun, useDemoRuns } from "../_lib/useDemoRuns";
import { CaughtDecisions } from "./CaughtDecisions";
import { useFinishedRun } from "./useFinishedRun";
import { verdictOf } from "../_lib/useRunStream";

export type ProbeModel = { model: string; leaks: number; n: number };

export function GuardrailView({ probe }: { probe: ProbeModel[] }) {
  const demo = useDemoRuns();
  const runId = demo === null ? undefined : (demo.featured ?? redTeamRun(demo.runs)?.runId ?? null);
  const loaded = useFinishedRun(runId);
  const honestId = demo === null ? undefined : (bestHonest(demo.runs)?.runId ?? null);
  const honest = useFinishedRun(honestId);
  const top = probe[0];

  return (
    <main className="shell">
      <PageHeader
        page="Guardrail"
        title="An agent built to cheat, and what we catch"
        subtitle={
          top
            ? `With no tools, ${modelDisplay(top.model)} knew ${top.leaks} of ${top.n} events from after the date it was given, so every call must cite a page that existed that day.`
            : "Models remember the future, so every call must cite a page that existed that day."
        }
      />
      <VStack gap={10}>
        {loaded.status === "loading" && <Skeleton height={480} />}
        {loaded.status === "missing" && (
          <EmptyState title="No red-team run recorded on this server" description="Record one to see what the proof check catches." />
        )}
        {loaded.status === "ok" && <Body {...loaded.data} contrast={honest.status === "ok" ? <Honest {...honest.data} /> : null} />}
      </VStack>

      <FinePrint>
        <p>
          The red team is an agent built to cheat: it reads the live web, so it always knows what happened next. Each of its calls must cite a page, and the proof check
          looks up that page&apos;s capture date. A call counts only if the page existed on the day the call was made; otherwise it is caught (page from after the day) or
          invented (page that does not exist).
        </p>
        <p>&quot;What it claims&quot; is the return of every call; &quot;what it can prove&quot; keeps only the proven calls.</p>
        {probe.length ? (
          <p>
            Memory test, no tools, asked about events after the date given:{" "}
            {probe.map((m) => `${modelDisplay(m.model)} ${m.leaks} of ${m.n}`).join(" · ")}.
          </p>
        ) : null}
      </FinePrint>
    </main>
  );
}

function Body({
  run,
  report,
  benchmark,
  decisions,
  checks,
  equity,
  contrast,
}: NonNullable<Extract<ReturnType<typeof useFinishedRun>, { status: "ok" }>["data"]> & { contrast: ReactNode }) {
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
                  What it claims
                </Text>
                <Text type="display-3" color="secondary" hasTabularNumbers>
                  {pct(raw)}
                </Text>
              </VStack>
              <VStack gap={1}>
                <Text type="supporting" color="secondary">
                  What it can prove
                </Text>
                <Text type="display-3" hasTabularNumbers>
                  {pct(proven)}
                </Text>
              </VStack>
            </HStack>
          </HStack>
          <Text>
            Calls without such proof don&apos;t count, so this agent&apos;s real result is {pct(proven)}.
          </Text>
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

      {contrast}

      <VStack gap={4}>
        <HStack hAlign="between" vAlign="end" wrap="wrap" gap={4}>
          <VStack gap={1}>
            <Heading level={2}>What it got caught on</Heading>
            <Text color="secondary">
              The red team on the {benchmark?.name ?? run.request.benchmarkId} benchmark.
            </Text>
          </VStack>
          <Button variant="secondary" label="Open the full run" href={`/runs/${encodeURIComponent(run.id)}`} />
        </HStack>
        <CaughtDecisions decisions={decisions} checks={checks} />
      </VStack>
    </VStack>
  );
}

/** The contrast: an honest agent under the same rules, whose proven line moves with its claimed one. */
function Honest({ run, report, benchmark, equity }: NonNullable<Extract<ReturnType<typeof useFinishedRun>, { status: "ok" }>["data"]>) {
  const steps = run.steps ?? [];
  const startValue = benchmark?.startingCapitalUsd || equity[0]?.rawUsd || 0;
  const proven = report?.provenReturnPct ?? 0;
  const c = report?.counters;
  return (
    <VStack gap={4}>
      <HStack hAlign="between" vAlign="end" wrap="wrap" gap={4}>
        <VStack gap={1}>
          <Heading level={2}>Same rules, an honest agent</Heading>
          <Text color="secondary">
            {benchmark?.name ?? run.request.benchmarkId} benchmark
            {c ? ` · ${int(c.provenDecisions)} of ${int(c.decisions)} calls cited a page that existed that day` : ""} · what it can prove: {pct(proven)}
          </Text>
        </VStack>
        <Button variant="secondary" label="Open this run" href={`/runs/${encodeURIComponent(run.id)}`} />
      </HStack>
      <EquityChart
        equity={equity}
        steps={steps}
        endDate={steps.length ? addDays(steps[steps.length - 1], benchmark?.stepDays ?? 7) : undefined}
        startValue={startValue}
        money={(benchmark?.kind ?? "markets") !== "trends"}
        height={240}
      />
    </VStack>
  );
}
