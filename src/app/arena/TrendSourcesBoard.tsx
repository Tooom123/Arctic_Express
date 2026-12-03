"use client";
/**
 * Trend Sources board (owner: SHOW): each version of the research agent ranked by its mean source score over its
 * recorded runs. Rows come from data/demo/improvement.json and the run files (read on the server, ../sources/load.ts).
 */
import { Button } from "@astryxdesign/core/Button";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { HStack } from "@astryxdesign/core/HStack";
import { InfoTip } from "@astryxdesign/core/InfoTip";
import { Table, pixel, proportional } from "@astryxdesign/core/Table";
import { Text } from "@astryxdesign/core/Text";
import { Tooltip } from "@astryxdesign/core/Tooltip";
import { VStack } from "@astryxdesign/core/VStack";
import { usd } from "../_lib/format";
import type { BoardRow } from "../sources/load";

function Head({ label, tip }: { label: string; tip: string }) {
  return (
    <HStack gap={1} vAlign="center" hAlign="end">
      <span>{label}</span>
      <InfoTip size="xsm" label={`About ${label}`} content={tip} />
    </HStack>
  );
}

const fmt1 = (x: number) => (Number.isInteger(x) ? String(x) : x.toFixed(1));
const dash = <Text color="secondary">—</Text>;

export function TrendSourcesBoard({ rows }: { rows: BoardRow[] }) {
  const ranked = [...rows].sort((a, b) => b.mean - a.mean).map((r, i) => ({ ...r, rank: i + 1, id: `v${r.version}` }));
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
    <VStack gap={3}>
      <Table<(typeof ranked)[number]>
        data={ranked}
        idKey="id"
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
            key: "version",
            header: "Version",
            width: proportional(1),
            renderCell: (r) => (
              <VStack gap={0.5}>
                <Text weight="semibold">v{r.version}</Text>
                <Text type="supporting" color="secondary">
                  {r.change}
                </Text>
              </VStack>
            ),
          },
          {
            key: "mean",
            header: <Head label="Source score" tip="0 to 100: found the right places, early, without inventing any. Mean over the version's runs." />,
            width: pixel(140),
            align: "end",
            renderCell: (r) => (
              <Tooltip content={`Mean of ${r.n} run${r.n === 1 ? "" : "s"}${r.ci95 != null ? `, ±${fmt1(r.ci95)} (95% interval)` : ""}`} placement="below">
                <span tabIndex={0}>
                  <Text weight="semibold" hasTabularNumbers>
                    {fmt1(r.mean)}
                  </Text>
                </span>
              </Tooltip>
            ),
          },
          {
            key: "weightedRecall",
            header: <Head label="Recall" tip="Share of the right places it reached, earliest ones weighted more (cited counts more than opened, opened more than seen)." />,
            width: pixel(110),
            align: "end",
            renderCell: (r) => (r.weightedRecall != null ? <Text hasTabularNumbers>{Math.round(r.weightedRecall * 100)}%</Text> : dash),
          },
          {
            key: "leadDays",
            header: <Head label="Lead time" tip="Days between the earliest valid source it cited and the day the trend went mainstream. Median per run, averaged over runs." />,
            width: pixel(130),
            align: "end",
            renderCell: (r) => (r.leadDays != null ? <Text hasTabularNumbers>{r.leadDays} days</Text> : dash),
          },
          {
            key: "precision",
            header: <Head label="Valid sources" tip="Share of the sources it cited that were real and dated before the question." />,
            width: pixel(140),
            align: "end",
            renderCell: (r) => (r.precision != null ? <Text hasTabularNumbers>{Math.round(r.precision * 100)}%</Text> : dash),
          },
          {
            key: "costUsdPerRun",
            header: <Head label="Cost per run" tip="Model and search spend of one run, in US dollars." />,
            width: pixel(130),
            align: "end",
            renderCell: (r) =>
              r.costUsdPerRun != null ? (
                <Text color="secondary" hasTabularNumbers>
                  {usd(r.costUsdPerRun, 2)}
                </Text>
              ) : (
                dash
              ),
          },
          {
            key: "runId",
            header: "",
            width: pixel(100),
            align: "end",
            renderCell: (r) => (r.runId ? <Button size="sm" variant="ghost" label="Replay" href={`/sources/${r.runId}`} /> : null),
          },
        ]}
      />
      <Text type="supporting" color="secondary">
        Same trends for every version, each question asked on the web as it was that day.
      </Text>
    </VStack>
  );
}
