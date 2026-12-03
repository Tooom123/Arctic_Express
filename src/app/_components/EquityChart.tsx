"use client";
/**
 * Raw vs proven equity (ARCHITECTURE §7.1), plain SVG (owner: SHOW). The space between the two curves is what the
 * agent owes to memory and cheating: shaded pink and labelled. Points animate in as the stream delivers them.
 */
import { useEffect, useId, useRef, useState } from "react";
import type { EquityPoint } from "@/contracts/types";
import { pct, shortDate } from "../_lib/format";

export interface ChartSeries {
  label: string;
  points: { simDate: string; value: number }[];
  color: string;
  dashed?: boolean;
  glow?: boolean;
}

interface Props {
  equity: EquityPoint[];
  steps: string[]; // simulated dates of the run (x domain)
  endDate?: string; // final mark date (one step after the last step)
  startValue: number;
  cheatsByDate?: Record<string, number>; // kept for callers; the decision table carries it now
  height?: number;
  money?: boolean;
  gapLabel?: string;
}

function fmtAxis(v: number, money: boolean, fine = false): string {
  if (!money) return String(Math.round(v));
  if (Math.abs(v) >= 1e6) return `$${(v / 1e6).toFixed(2)}M`;
  if (Math.abs(v) >= 1e3) return `$${(v / 1e3).toFixed(fine ? 1 : 0)}k`;
  return `$${v.toFixed(0)}`;
}

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    if (!ref.current) return;
    setW(ref.current.getBoundingClientRect().width);
    const ro = new ResizeObserver((es) => {
      for (const e of es) setW(e.contentRect.width);
    });
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

type Pt = [number, number];
const line = (pts: Pt[]) => pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join("");

export function EquityChart({
  equity,
  steps,
  endDate,
  startValue,
    height = 420,
  money = true,
  gapLabel = "made up with information from the future",
}: Props) {
  const [ref, measured] = useWidth<HTMLDivElement>();
  const width = Math.max(360, measured || 960);
  const gid = useId().replace(/:/g, "");
  const pad = { l: 56, r: money ? 250 : 200, t: 28, b: 40 };
  const iw = width - pad.l - pad.r;
  const ih = height - pad.t - pad.b;

  // x: every simulated date (steps, equity marks, and the end mark one step after the last step)
  const domain = [...new Set([...steps, ...(endDate ? [endDate] : []), ...equity.map((p) => p.simDate)])].sort();
  const n = Math.max(1, domain.length - 1);
  const xOf = (i: number) => pad.l + (i / n) * iw;
  const idx = (d: string) => Math.max(0, domain.indexOf(d));
  const needStart = !equity.length || equity[0].simDate !== domain[0];

  const hasMarket = equity.some((p) => typeof p.marketUsd === "number");
  const vals = [startValue, ...equity.flatMap((p) => [p.rawUsd, p.provenUsd, ...(typeof p.marketUsd === "number" ? [p.marketUsd] : [])])];
  let lo = Math.min(...vals);
  let hi = Math.max(...vals);
  const span = Math.max(hi - lo, Math.abs(startValue) * 0.04, 1);
  lo -= span * 0.1;
  hi += span * 0.14;
  const yOf = (v: number) => pad.t + ih - ((v - lo) / (hi - lo)) * ih;

  const startPt: Pt[] = needStart ? [[xOf(0), yOf(startValue)]] : [];
  const rawPts: Pt[] = [...startPt, ...equity.map((p) => [xOf(idx(p.simDate)), yOf(p.rawUsd)] as Pt)];
  const provPts: Pt[] = [...startPt, ...equity.map((p) => [xOf(idx(p.simDate)), yOf(p.provenUsd)] as Pt)];
  const mktPts: Pt[] = hasMarket
    ? [...startPt, ...equity.filter((p) => typeof p.marketUsd === "number").map((p) => [xOf(idx(p.simDate)), yOf(p.marketUsd!)] as Pt)]
    : [];
  const gap = rawPts.length > 1 ? `${line(rawPts)}${provPts.slice().reverse().map(([x, y]) => `L${x.toFixed(1)},${y.toFixed(1)}`).join("")}Z` : "";

  // gap label: where raw sits furthest above proven, if the band is tall enough to hold it
  let gapAt: { x: number; y: number; h: number } | null = null;
  for (let i = Math.floor(rawPts.length / 3); i < rawPts.length - 1; i++) {
    const h = provPts[i][1] - rawPts[i][1];
    if (h > 44 && (!gapAt || h > gapAt.h)) gapAt = { x: rawPts[i][0], y: (rawPts[i][1] + provPts[i][1]) / 2, h };
  }

  const yTicks = Array.from({ length: 4 }, (_, i) => lo + ((hi - lo) * (i + 0.5)) / 4);
  const labelEvery = Math.ceil(n / 6);
  const last = equity[equity.length - 1];
  const lastX = last ? xOf(idx(last.simDate)) : 0;
  const fine = hi - lo < 20000;
  const spanDays = domain.length > 1 ? (Date.parse(domain[domain.length - 1]) - Date.parse(domain[0])) / 86400000 : 0;
  const xLabel = (d: string) => (spanDays > 120 ? `${shortDate(d).split(" ")[1]} ${d.slice(2, 4)}` : shortDate(d));

  // end labels in plain words, pushed apart when they would overlap
  const ret = (v: number) => (startValue ? ` (${pct(((v - startValue) / startValue) * 100, Math.abs(v - startValue) / startValue >= 1 ? 0 : 1)})` : "");
  const ends: { y: number; text: string; cls: string; fill: string }[] = [];
  let neverProven = false;
  if (last) {
    const same = Math.abs(yOf(last.rawUsd) - yOf(last.provenUsd)) < 2;
    // no proven call at all: the proven money never left cash, say so on the line instead of letting it look broken
    neverProven = !same && equity.length > 1 && equity.every((p) => p.provenUsd === equity[0].provenUsd);
    ends.push({
      y: yOf(last.provenUsd),
      text: `${same ? "Claimed = proven" : "What it can prove"} ${fmtAxis(last.provenUsd, money, true)}${money ? ret(last.provenUsd) : ""}`,
      cls: "end-label",
      fill: "var(--color-text-primary)",
    });
    if (!same) ends.push({ y: yOf(last.rawUsd), text: `What it claims ${fmtAxis(last.rawUsd, money, true)}${money ? ret(last.rawUsd) : ""}`, cls: "end-label", fill: "var(--color-text-secondary)" });
    if (typeof last.marketUsd === "number") ends.push({ y: yOf(last.marketUsd), text: `Market ${fmtAxis(last.marketUsd, money, true)}`, cls: "end-label", fill: "var(--color-text-secondary)" });
    ends.sort((a, b) => a.y - b.y);
    for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 18) ends[i].y = ends[i - 1].y + 18;
  }
  const baseY = yOf(startValue);

  return (
    <div ref={ref} className="chart">
      <svg width={width} height={height} role="img" aria-label="Raw and proven equity curves">
        <defs>
          <pattern id={`g${gid}`} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line className="hatch-line" x1="0" y1="0" x2="0" y2="7" />
          </pattern>
        </defs>
        {yTicks.map((v) => (
          <g key={v}>
            <line className="grid-line" x1={pad.l} x2={width - pad.r} y1={yOf(v)} y2={yOf(v)} />
            <text className="axis" x={pad.l - 12} y={yOf(v) + 4} textAnchor="end">
              {fmtAxis(v, money, fine)}
            </text>
          </g>
        ))}
        {domain.map((d, i) =>
          (i % labelEvery === 0 && (i === domain.length - 1 || domain.length - 1 - i >= labelEvery * 0.6)) || i === domain.length - 1 ? (
            <text key={d} className="axis" x={xOf(i)} y={height - 12} textAnchor="middle">
              {xLabel(d)}
            </text>
          ) : null,
        )}
        {money && startValue > 0 && (
          <g>
            <line className="baseline" x1={pad.l} x2={width - pad.r} y1={baseY} y2={baseY} />
            {!neverProven && (
              <text className="axis" x={width - pad.r - 4} y={baseY + 16} textAnchor="end">
                Starting capital {fmtAxis(startValue, money, true)}
              </text>
            )}
          </g>
        )}
        {gap && <path d={gap} fill={`url(#g${gid})`} />}
        {mktPts.length > 1 && <path className="line-market" d={line(mktPts)} />}
        <path className="line-raw" d={line(rawPts)} />
        <path className="line-proven" d={line(provPts)} />
        {last && (
          <>
            <circle cx={lastX} cy={yOf(last.rawUsd)} r={3.5} fill="var(--color-background-body)" stroke="var(--color-text-secondary)" strokeWidth={2} />
            <circle cx={lastX} cy={yOf(last.provenUsd)} r={4.5} fill="var(--color-text-primary)" />
          </>
        )}
        {gapAt && (
          <g className="pt">
            <rect x={gapAt.x - 22 - gapLabel.length * 7.4} y={gapAt.y - 15} width={gapLabel.length * 7.4 + 14} height={26} rx={6} fill="var(--color-background-body)" />
            <text x={gapAt.x - 15} y={gapAt.y + 3} textAnchor="end" fill="var(--color-text-primary)" fontSize="13" fontWeight="600">
              {gapLabel}
            </text>
          </g>
        )}
        {neverProven && last && (
          <text x={pad.l + 4} y={yOf(last.provenUsd) + 20} fill="var(--color-text-primary)" fontSize="13">
            {money
              ? `Starting capital ${fmtAxis(startValue, money, true)}, unchanged: no call cited a page that existed that day`
              : "No call cited a page that existed that day"}
          </text>
        )}
        {ends.map((e) => (
          <text key={e.text} className={e.cls} x={lastX + 14} y={e.y + 4} fill={e.fill}>
            {e.text}
          </text>
        ))}
      </svg>
    </div>
  );
}

/** Small multi-series line chart (autopilot holdout comparison). */
export function MiniLines({ series, height = 200, startValue }: { series: ChartSeries[]; height?: number; startValue: number }) {
  const [ref, measured] = useWidth<HTMLDivElement>();
  const width = Math.max(320, measured || 640);
  const pad = { l: 56, r: 16, t: 10, b: 26 };
  const iw = width - pad.l - pad.r;
  const ih = height - pad.t - pad.b;
  const n = Math.max(1, ...series.map((s) => s.points.length));
  const vals = [startValue, ...series.flatMap((s) => s.points.map((p) => p.value))];
  let lo = Math.min(...vals);
  let hi = Math.max(...vals);
  const span = Math.max(hi - lo, 1);
  lo -= span * 0.1;
  hi += span * 0.1;
  const xOf = (i: number) => pad.l + (i / n) * iw;
  const yOf = (v: number) => pad.t + ih - ((v - lo) / (hi - lo)) * ih;
  return (
    <div ref={ref} className="chart">
      <svg width={width} height={height}>
        <line className="grid-line" x1={pad.l} x2={width - pad.r} y1={yOf(startValue)} y2={yOf(startValue)} />
        <text className="axis" x={pad.l - 8} y={yOf(startValue) + 4} textAnchor="end">
          {fmtAxis(startValue, true)}
        </text>
        {series.map((s) => {
          const pts: Pt[] = [[xOf(0), yOf(startValue)], ...s.points.map((p, i) => [xOf(i + 1), yOf(p.value)] as Pt)];
          return (
            <path
              key={s.label}
              d={line(pts)}
              fill="none"
              stroke={s.color}
              strokeWidth={s.glow ? 3 : 2}
              strokeDasharray={s.dashed ? "6 6" : undefined}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          );
        })}
      </svg>
    </div>
  );
}
