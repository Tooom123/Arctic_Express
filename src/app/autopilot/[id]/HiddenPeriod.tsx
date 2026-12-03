"use client";
/** Hidden-period climax (owner: SHOW): v1 vs the best version, each played once on a period never seen in tuning. */
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import type { EquityPoint } from "@/contracts/types";
import { shortDate } from "../../_lib/format";
import { signed, signedPct } from "./Lineage";
import { ReturnChart, type ChartSeries } from "./ReturnChart";

export interface HoldoutSide {
  version: number;
  runId: string;
  provenPct: number;
  score: number;
  marketPct?: number;
  cheated?: number;
  equity?: EquityPoint[];
  period?: { from: string; to: string };
}

function Big({ label, value, muted, href }: { label: string; value: string; muted?: boolean; href?: string }) {
  const num = (
    <Text type="display-1" color={muted ? "secondary" : "primary"} hasTabularNumbers>
      {value}
    </Text>
  );
  return (
    <VStack gap={1}>
      <Text type="supporting" color="secondary">
        {label}
      </Text>
      {href ? (
        <a href={href} style={{ color: "inherit", textDecoration: "none" }}>
          {num}
        </a>
      ) : (
        num
      )}
    </VStack>
  );
}

export function HiddenPeriod({
  before,
  after,
  pendingCopy,
}: {
  before?: HoldoutSide;
  after?: HoldoutSide;
  devDelta?: { provenPts: number; version: number }; // kept for callers
  pendingCopy?: string;
}) {
  const period = before?.period ?? after?.period;
  const same = !!before && !!after && before.runId === after.runId;
  const best = same ? undefined : after;
  const report = (s: HoldoutSide) => `/runs/${encodeURIComponent(s.runId)}/report`;

  const series: ChartSeries[] = [];
  if (before?.equity?.some((p) => typeof p.marketUsd === "number"))
    series.push({ key: "m", cls: "line-market", label: "Buy and hold", points: before.equity.filter((p) => typeof p.marketUsd === "number").map((p) => ({ simDate: p.simDate, value: p.marketUsd as number })) });
  if (before?.equity?.length) series.push({ key: "b", cls: "line-raw", label: `v${before.version}`, points: before.equity.map((p) => ({ simDate: p.simDate, value: p.provenUsd })) });
  if (best?.equity?.length) series.push({ key: "a", cls: "line-proven", label: `v${best.version}`, points: best.equity.map((p) => ({ simDate: p.simDate, value: p.provenUsd })) });

  return (
    <section className="aura run-aura">
      <div className="glass run-glass">
        <Text type="supporting" color="secondary">
          Hidden period, played once{period ? ` · ${shortDate(period.from)} → ${shortDate(period.to)}` : ""}
        </Text>
        {!before ? (
          <Text type="large" color="secondary">
            {pendingCopy ?? "Not played yet."}
          </Text>
        ) : (
          <HStack gap={10} vAlign="end" wrap="wrap">
            <Big label={`v${before.version} proven`} value={signedPct(before.provenPct, 2)} muted={!!best} href={report(before)} />
            {best && <Big label={`v${best.version} proven`} value={signedPct(best.provenPct, 2)} href={report(best)} />}
            <VStack gap={1}>
              <Text type="supporting" color="secondary">
                {best ? "Delta" : same ? "No version beat v1" : "Best version"}
              </Text>
              <Text type="display-3" color={best ? "primary" : "secondary"} hasTabularNumbers>
                {best ? `${signed(best.provenPct - before.provenPct, 2)} pts` : same ? "v1 kept" : "next"}
              </Text>
            </VStack>
          </HStack>
        )}
        {series.length > 1 && <ReturnChart series={series} height={220} />}
      </div>
    </section>
  );
}
