"use client";
/** The benchmarks an agent can be sent into (owner: SHOW): GET /api/v1/benchmarks, best recorded honest run of each. */
import { useEffect, useState } from "react";
import type { Benchmark } from "@/contracts/types";
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { Table, pixel, proportional } from "@astryxdesign/core/Table";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { SAMPLE_BENCHMARKS as BUNDLED } from "../_fixtures/benchmarks";
import { getBenchmarks } from "../_lib/api";
import { dayDate, pct } from "../_lib/format";
import { bestHonest, useDemoRuns } from "../_lib/useDemoRuns";

type Row = {
  id: string;
  name: string;
  about: string;
  items: string;
  period: string;
  best: string;
  href: string | null;
} & Record<string, unknown>;

const firstSentence = (s: string) => s.match(/^.*?[.!?](\s|$)/)?.[0].trim() ?? s;
const monthYear = (d: string) => dayDate(d).split(" ").slice(1).join(" ");

function itemsLabel(b: Benchmark): string {
  const ids = b.universe.map((i) => (b.kind === "trends" ? i.label : i.id));
  return ids.length > 6 ? `${ids.slice(0, 5).join(", ")} +${ids.length - 5}` : ids.join(", ");
}

export function Benchmarks() {
  const [list, setList] = useState<Benchmark[]>(BUNDLED);
  const demo = useDemoRuns();
  useEffect(() => {
    void getBenchmarks().then((r) => {
      if (r.ok && Array.isArray(r.data) && r.data.length) setList(r.data);
    });
  }, []);

  const live = list.filter((b) => b.status === "live" && b.universe.length);
  const next = list.filter((b) => b.status !== "live" || !b.universe.length);
  const rows: Row[] = live.map((b) => {
    const best = demo ? bestHonest(demo.runs, b.id) : undefined;
    const step = b.stepDays === 7 ? "weekly" : `every ${b.stepDays} days`;
    return {
      id: b.id,
      name: b.name,
      about: firstSentence(b.description),
      items: itemsLabel(b),
      period: `${monthYear(b.dev.from)} → ${monthYear(b.dev.to)} · ${step}`,
      best: best ? `${best.score}/100 · ${pct(best.provenReturnPct ?? 0)} proven` : demo ? "Red team only" : "…",
      href: best ? `/runs/${best.runId}` : demo?.featured && !best ? `/runs/${demo.featured}` : null,
    };
  });

  return (
    <VStack gap={3}>
      <Heading level={2}>Benchmarks</Heading>
      <Table<Row>
        data={rows}
        idKey="id"
        columns={[
          {
            key: "name",
            header: "Benchmark",
            width: proportional(1.6),
            renderCell: (r) => (
              <VStack gap={0.5}>
                <Text weight="semibold">{r.name}</Text>
                <Text type="supporting" color="secondary">
                  {r.about}
                </Text>
              </VStack>
            ),
          },
          { key: "items", header: "Assets", width: proportional(1), renderCell: (r) => <Text color="secondary">{r.items}</Text> },
          { key: "period", header: "Period", width: pixel(210), renderCell: (r) => <Text color="secondary" hasTabularNumbers>{r.period}</Text> },
          { key: "best", header: "Best honest run", width: pixel(190), align: "end", renderCell: (r) => <Text hasTabularNumbers>{r.best}</Text> },
          {
            key: "href",
            header: "",
            width: pixel(100),
            align: "end",
            renderCell: (r) => (r.href ? <Button variant="ghost" size="sm" label="Replay" href={r.href} /> : null),
          },
        ]}
      />
      {next.length > 0 && (
        <Text type="supporting" color="secondary">
          Coming next: {next.map((b) => b.name).join(", ")}
        </Text>
      )}
    </VStack>
  );
}
