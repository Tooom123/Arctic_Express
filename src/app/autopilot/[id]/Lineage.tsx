"use client";
/** Version timeline v1 → v2 → … (owner: SHOW): one table row per version; parallel branches share their round. */
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Table, pixel, proportional } from "@astryxdesign/core/Table";
import { Text } from "@astryxdesign/core/Text";
import { int } from "../../_lib/format";

export interface LineageNode {
  key: string;
  version: number;
  title?: string; // recommendation applied to produce this version
  devScore?: number;
  provenPct?: number;
  credits?: number | null; // null = not billed (shown as —)
  runId?: string;
  state: "kept" | "dropped" | "pending";
  badge?: { text: string; ink?: boolean };
  delta?: number; // dev score vs the version it came from
  branch?: string;
}

export interface LineageRound {
  key: string;
  label: string;
  nodes: LineageNode[];
}

export function signedPct(n: number, digits = 1): string {
  return `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n).toFixed(digits)}%`;
}

export function signed(n: number, digits = 0): string {
  return `${n > 0 ? "+" : n < 0 ? "−" : "±"}${Math.abs(n).toFixed(digits)}`;
}

type Row = { [K in keyof LineageNode]: LineageNode[K] } & { round: string };

export function Lineage({ rounds, hideProven }: { rounds: LineageRound[]; queued?: number; hideProven?: boolean }) {
  const rows: Row[] = rounds.flatMap((r) => r.nodes.map((n) => ({ ...n, round: r.label })));
  const dim = (n: Row) => (n.state === "kept" ? "primary" : "secondary");
  return (
    <Table<Row>
      data={rows}
      idKey="key"
      columns={[
        {
          key: "version",
          header: "Version",
          width: pixel(120),
          renderCell: (n) => (
            <Text weight={n.state === "kept" ? "semibold" : undefined} color={dim(n)} hasTabularNumbers>
              v{n.version}
              {n.branch ? ` ${n.branch}` : ""}
            </Text>
          ),
        },
        {
          key: "title",
          header: "Change applied",
          width: proportional(1),
          renderCell: (n) => (
            <Text color={n.title && n.state !== "pending" ? dim(n) : "secondary"}>
              {n.state === "pending" ? "Running…" : (n.title ?? "Starting config")}
              {n.badge?.ink ? " · best" : ""}
            </Text>
          ),
        },
        {
          key: "devScore",
          header: "Dev score",
          width: pixel(130),
          align: "end",
          renderCell: (n) => (
            <Text color={dim(n)} hasTabularNumbers>
              {typeof n.devScore === "number" ? n.devScore : "—"}
              {typeof n.delta === "number" ? ` (${signed(n.delta)})` : ""}
            </Text>
          ),
        },
        ...(hideProven ? [] : [
        {
          key: "provenPct",
          header: "Proven return",
          width: pixel(140),
          align: "end" as const,
          renderCell: (n: Row) => (
            <Text color={dim(n)} hasTabularNumbers>
              {typeof n.provenPct === "number" ? signedPct(n.provenPct) : "—"}
            </Text>
          ),
        }
        ]),
        {
          key: "credits",
          header: "Credits",
          width: pixel(100),
          align: "end",
          renderCell: (n) => (
            <Text color="secondary" hasTabularNumbers>
              {typeof n.credits === "number" ? int(n.credits) : "—"}
            </Text>
          ),
        },
      ]}
      emptyState={<EmptyState isCompact title="No version yet" />}
    />
  );
}
