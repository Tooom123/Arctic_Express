"use client";
/** Recorded runs (owner: SHOW): GET /api/v1/demo/runs — every number comes from a recorded run. */
import { useEffect, useState } from "react";
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Table, pixel, proportional } from "@astryxdesign/core/Table";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { getDemoRuns, type RecordedSummary } from "../_lib/api";
import { agentDisplay, pct } from "../_lib/format";

type Row = RecordedSummary & Record<string, unknown>;

export function RecordedRuns() {
  const [runs, setRuns] = useState<RecordedSummary[] | null>(null);
  useEffect(() => {
    void getDemoRuns().then((r) => setRuns(r.ok ? r.data.runs : []));
  }, []);
  if (runs && !runs.length) return null;
  return (
    <VStack gap={3}>
      <Heading level={2}>Recorded runs</Heading>
      {!runs ? (
        <Skeleton height={200} />
      ) : (
        <Table<Row>
          data={runs.slice(0, 8) as Row[]}
          idKey="runId"
          hasHover
          columns={[
            { key: "agent", header: "Agent", width: proportional(1.4), renderCell: (r) => <Text weight="semibold">{agentDisplay(r.agentId, r.configVersion)}</Text> },
            { key: "benchmarkId", header: "Benchmark", width: proportional(1), renderCell: (r) => <Text color="secondary">{r.benchmarkId}{r.kind === "holdout" ? " · hidden" : ""}</Text> },
            { key: "proven", header: "Proven", width: pixel(110), align: "end", renderCell: (r) => <Text hasTabularNumbers weight="semibold">{r.provenReturnPct === undefined ? "—" : pct(r.provenReturnPct)}</Text> },
            { key: "raw", header: "Raw", width: pixel(110), align: "end", renderCell: (r) => <Text hasTabularNumbers color="secondary">{r.rawReturnPct === undefined ? "—" : pct(r.rawReturnPct)}</Text> },
            { key: "score", header: "Score", width: pixel(90), align: "end", renderCell: (r) => <Text hasTabularNumbers>{r.score ?? "—"}</Text> },
            { key: "open", header: "", width: pixel(110), align: "end", renderCell: (r) => <Button variant="ghost" size="sm" label="Replay" href={`/runs/${r.runId}`} /> },
          ]}
        />
      )}
    </VStack>
  );
}
