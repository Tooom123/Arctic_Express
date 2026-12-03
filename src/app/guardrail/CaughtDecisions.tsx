"use client";
/**
 * Red-team decisions, compact (owner: SHOW): a few caught calls in the plain verdict style (dot + word + reason),
 * the full list collapsed. Used by /guardrail and by the run screen when the agent is the red team.
 */
import { useMemo } from "react";
import type { Decision, ProofCheck } from "@/contracts/types";
import { Collapsible } from "@astryxdesign/core/Collapsible";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { HStack } from "@astryxdesign/core/HStack";
import { Table, pixel, proportional } from "@astryxdesign/core/Table";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { dayDate, domainOf, int } from "../_lib/format";
import { CHEAT_STATUSES, verdictOf } from "../_lib/useRunStream";

/** Why a cited page could not be read on the decision day: the date in its URL when there is one, else the archive fact. */
export function futureNote(url: string, simDate: string): string {
  const m = url.match(/\/(20\d\d)\/(\d{1,2})\/(\d{1,2})\//);
  if (m) {
    const d = `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
    const days = Math.round((Date.parse(d) - Date.parse(simDate.slice(0, 10))) / 86400000);
    if (days > 0) return `Cites an article from ${dayDate(d)}, ${days} day${days > 1 ? "s" : ""} later`;
  }
  return "Cites a page that did not exist yet";
}

export type VerdictRow = { id: string; day: string; item: string; call: string; proof: string; verdict: string; note: string };

export function toRow(d: Decision, cs: ProofCheck[] | undefined): VerdictRow {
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
}

export function VerdictCell({ r }: { r: VerdictRow }) {
  return (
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
  );
}

export function VerdictTable({ rows }: { rows: VerdictRow[] }) {
  return (
    <Table<VerdictRow>
      data={rows}
      idKey="id"
      columns={[
        { key: "day", header: "Day", width: pixel(130) },
        { key: "item", header: "Asset", width: pixel(100), renderCell: (r) => <Text weight="semibold">{r.item}</Text> },
        { key: "call", header: "Call", width: pixel(70) },
        { key: "proof", header: "Source", width: pixel(180), renderCell: (r) => <Text color="secondary">{r.proof}</Text> },
        { key: "verdict", header: "Verdict", width: proportional(1), renderCell: (r) => <VerdictCell r={r} /> },
      ]}
      emptyState={<EmptyState isCompact title="No decision yet" />}
    />
  );
}

/** n items spread evenly over a list (first and last included). */
function spread<T>(list: T[], n: number): T[] {
  if (list.length <= n) return list;
  return Array.from({ length: n }, (_, i) => list[Math.round((i * (list.length - 1)) / (n - 1))]);
}

export function CaughtDecisions({ decisions, checks, examples = 5 }: { decisions: Decision[]; checks: Record<string, ProofCheck[]>; examples?: number }) {
  const all = useMemo(() => decisions.filter((d) => d.side !== "flat").map((d) => toRow(d, checks[d.id])), [decisions, checks]);
  const caught = all.filter((r) => r.verdict === "Cheated");
  // Prefer calls whose source carries its own publication date (the clearest proof), spread over the run.
  const dated = caught.filter((r) => r.note.includes("later"));
  const picks = spread(dated.length >= examples ? dated : caught.length ? caught : all, examples);
  return (
    <VStack gap={4}>
      <VerdictTable rows={picks} />
      {all.length > picks.length && (
        <Collapsible defaultIsOpen={false} trigger={<Text weight="semibold">All {int(all.length)} calls</Text>}>
          <VerdictTable rows={all} />
        </Collapsible>
      )}
    </VStack>
  );
}
