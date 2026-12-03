"use client";
/** Per-run price table (owner: SHOW). Rows are computed on the server from the live catalog. */
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Table, pixel, proportional } from "@astryxdesign/core/Table";
import { Text } from "@astryxdesign/core/Text";

export type PriceRow = {
  id: string;
  name: string;
  items: number;
  devSteps: number;
  holdoutSteps: number;
  perStepItem: number;
  dev: number;
  holdout: number;
};

const n = (x: number) => x.toLocaleString("en-US");

/** 0.1666… → "1/6": simple fractions read better than float noise. */
function rate(x: number): string {
  if (Number.isInteger(x)) return String(x);
  for (let d = 2; d <= 12; d++) if (Math.abs(x * d - Math.round(x * d)) < 1e-9) return `${Math.round(x * d)}/${d}`;
  return x.toFixed(2);
}

export function RunPrices({ rows }: { rows: PriceRow[] }) {
  return (
    <Table<PriceRow>
      data={rows}
      idKey="id"
      columns={[
        { key: "name", header: "Benchmark", width: proportional(1), renderCell: (r) => <Text weight="semibold">{r.name}</Text> },
        {
          key: "items",
          header: "Items × steps × rate",
          width: pixel(200),
          align: "end",
          renderCell: (r) => (
            <Text color="secondary" hasTabularNumbers>
              {r.items} × {r.devSteps}
              {` × ${rate(r.perStepItem)}`}
            </Text>
          ),
        },
        {
          key: "dev",
          header: "Practice run",
          width: pixel(150),
          align: "end",
          renderCell: (r) => (
            <Text weight="semibold" hasTabularNumbers>
              {n(r.dev)} credits
            </Text>
          ),
        },
        {
          key: "holdout",
          header: "Unseen-period run",
          width: pixel(170),
          align: "end",
          renderCell: (r) => (
            <Text color="secondary" hasTabularNumbers>
              {r.holdoutSteps ? `${n(r.holdout)} credits` : "n/a"}
            </Text>
          ),
        },
      ]}
      emptyState={<EmptyState isCompact title="No live benchmark on this server" />}
    />
  );
}
