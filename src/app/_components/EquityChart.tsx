"use client";
/** Raw vs proven equity curves (ARCHITECTURE §7.1). Plain SVG, animates as points arrive. */
import { useEffect, useRef, useState } from "react";
import type { EquityPoint } from "@/contracts/types";
import { shortDate } from "../_lib/format";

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
  cheatsByDate?: Record<string, number>;
  height?: number;
  money?: boolean;
}

function fmtAxis(v: number, money: boolean, fine = false): string {
  if (!money) return String(Math.round(v));
  if (Math.abs(v) >= 1e6) return `$${(v / 1e6).toFixed(2)}M`;
  if (Math.abs(v) >= 1e3) return `$${(v / 1e3).toFixed(fine ? 1 : 0)}k`;
  return `$${v.toFixed(0)}`;
}

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(900);
  useEffect(() => {
    if (!ref.current) return;
    setW(Math.max(320, ref.current.getBoundingClientRect().width));
    const ro = new ResizeObserver((es) => {
      for (const e of es) setW(Math.max(320, e.contentRect.width));
    });
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

export function EquityChart({ equity, steps, endDate, startValue, cheatsByDate = {}, height = 380, money = true }: Props) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const pad = { l: 64, r: 168, t: 24, b: 34 };
  const iw = width - pad.l - pad.r;
  const ih = height - pad.t - pad.b;

  // x: every simulated date (steps, equity marks, and the end mark one step after the last step)
  const domain = [...new Set([...steps, ...(endDate ? [endDate] : []), ...equity.map((p) => p.simDate)])].sort();
  const n = Math.max(1, domain.length - 1);
  const xOf = (i: number) => pad.l + (i / n) * iw;
  const idx = (d: string) => Math.max(0, domain.indexOf(d));
  // equity marks start at the first date with the starting capital; add that point if the stream has not sent it
  const needStart = !equity.length || equity[0].simDate !== domain[0];

  // Market reference (equal-weight buy and hold of the universe, HARNESS): only when the run carries it.
  const hasMarket = equity.some((p) => typeof p.marketUsd === "number");
  const vals = [startValue, ...equity.flatMap((p) => [p.rawUsd, p.provenUsd, ...(typeof p.marketUsd === "number" ? [p.marketUsd] : [])])];
  let lo = Math.min(...vals);
  let hi = Math.max(...vals);
  const span = Math.max(hi - lo, Math.abs(startValue) * 0.04, 1);
  lo -= span * 0.12;
  hi += span * 0.12;
  const yOf = (v: number) => pad.t + ih - ((v - lo) / (hi - lo)) * ih;

  const startPt: [number, number][] = needStart ? [[xOf(0), yOf(startValue)]] : [];
  const rawPts: [number, number][] = [...startPt, ...equity.map((p) => [xOf(idx(p.simDate)), yOf(p.rawUsd)] as [number, number])];
  const provPts: [number, number][] = [...startPt, ...equity.map((p) => [xOf(idx(p.simDate)), yOf(p.provenUsd)] as [number, number])];
  const path = (pts: [number, number][]) => pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join("");
  const mktPts: [number, number][] = hasMarket
    ? [...startPt, ...equity.filter((p) => typeof p.marketUsd === "number").map((p) => [xOf(idx(p.simDate)), yOf(p.marketUsd!)] as [number, number])]
    : [];
  const gap = rawPts.length > 1 ? `${path(rawPts)}${provPts.slice().reverse().map(([x, y]) => `L${x.toFixed(1)},${y.toFixed(1)}`).join("")}Z` : "";

  const ticks = 5;
  const yTicks = Array.from({ length: ticks }, (_, i) => lo + ((hi - lo) * (i + 0.5)) / ticks);
  const labelEvery = Math.ceil(n / 7);
  const last = equity[equity.length - 1];

  return (
    <div ref={ref} className="chart-wrap">
      <svg width={width} height={height} role="img" aria-label="Raw and proven equity curves">
        {yTicks.map((v) => (
          <g key={v}>
            <line className="grid-line" x1={pad.l} x2={width - pad.r} y1={yOf(v)} y2={yOf(v)} />
            <text className="axis-label" x={pad.l - 10} y={yOf(v) + 4} textAnchor="end">
              {fmtAxis(v, money, hi - lo < 20000)}
            </text>
          </g>
        ))}
        <line
          x1={pad.l}
          x2={width - pad.r}
          y1={yOf(startValue)}
          y2={yOf(startValue)}
          stroke="var(--faint)"
          strokeDasharray="2 4"
        />
        {domain.map((d, i) =>
          i % labelEvery === 0 || i === domain.length - 1 ? (
            <text key={d} className="axis-label" x={xOf(i)} y={height - 10} textAnchor="middle">
              {shortDate(d)}
            </text>
          ) : null,
        )}
        {gap && <path className="area-gap" d={gap} />}
        {mktPts.length > 1 && <path d={path(mktPts)} fill="none" stroke="var(--muted)" strokeWidth={1.8} strokeDasharray="1.5 5" strokeLinecap="round" opacity={0.9} />}
        <path className="line-raw" d={path(rawPts)} />
        <path className="line-proven" d={path(provPts)} />
        {equity.map((p) => {
          const x = xOf(idx(p.simDate));
          const c = cheatsByDate[p.simDate] ?? 0;
          return (
            <g key={p.simDate}>
              <circle className="pt" cx={x} cy={yOf(p.rawUsd)} r={3.5} fill="var(--raw)" />
              <circle className="pt" cx={x} cy={yOf(p.provenUsd)} r={5} fill="var(--proven)" />
              {c > 0 && (
                <g className="pt">
                  <path
                    className="cheat-mark"
                    d={`M${x - 8},${yOf(p.rawUsd) - 14} L${x + 8},${yOf(p.rawUsd) - 14} L${x},${yOf(p.rawUsd) - 4} Z`}
                  />
                  <text
                    x={x}
                    y={yOf(p.rawUsd) - 19}
                    textAnchor="middle"
                    fill="var(--future)"
                    fontSize="12"
                    fontWeight="800"
                    fontFamily="var(--mono)"
                  >
                    {c}
                  </text>
                </g>
              )}
            </g>
          );
        })}
        {last && (
          <>
            {Math.abs(yOf(last.rawUsd) - yOf(last.provenUsd)) < 14 ? (
              <text className="end-label" x={xOf(idx(last.simDate)) + 10} y={yOf(last.provenUsd) + 4} fill="var(--proven)">
                RAW = PROVEN {fmtAxis(last.provenUsd, money, true)}
              </text>
            ) : (
              <>
                <text className="end-label" x={xOf(idx(last.simDate)) + 10} y={yOf(last.rawUsd) + 4} fill="var(--raw)">
                  RAW {fmtAxis(last.rawUsd, money, true)}
                </text>
                <text className="end-label" x={xOf(idx(last.simDate)) + 10} y={yOf(last.provenUsd) + 4} fill="var(--proven)">
                  PROVEN {fmtAxis(last.provenUsd, money, true)}
                </text>
              </>
            )}
            {typeof last.marketUsd === "number" && Math.abs(yOf(last.marketUsd) - yOf(last.rawUsd)) > 12 && Math.abs(yOf(last.marketUsd) - yOf(last.provenUsd)) > 12 && (
              <text className="end-label" x={xOf(idx(last.simDate)) + 10} y={yOf(last.marketUsd) + 4} fill="var(--muted)">
                MARKET {fmtAxis(last.marketUsd, money, true)}
              </text>
            )}
          </>
        )}
      </svg>
    </div>
  );
}

/** Small multi-series line chart (autopilot holdout comparison). */
export function MiniLines({ series, height = 200, startValue }: { series: ChartSeries[]; height?: number; startValue: number }) {
  const [ref, width] = useWidth<HTMLDivElement>();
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
    <div ref={ref}>
      <svg width={width} height={height}>
        <line x1={pad.l} x2={width - pad.r} y1={yOf(startValue)} y2={yOf(startValue)} stroke="var(--faint)" strokeDasharray="2 4" />
        <text className="axis-label" x={pad.l - 8} y={yOf(startValue) + 4} textAnchor="end">
          {fmtAxis(startValue, true)}
        </text>
        {series.map((s) => {
          const pts = [[xOf(0), yOf(startValue)], ...s.points.map((p, i) => [xOf(i + 1), yOf(p.value)])];
          return (
            <path
              key={s.label}
              d={pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join("")}
              fill="none"
              stroke={s.color}
              strokeWidth={s.glow ? 4 : 2.5}
              strokeDasharray={s.dashed ? "7 5" : undefined}
              style={s.glow ? { filter: `drop-shadow(0 0 6px ${s.color})` } : undefined}
            />
          );
        })}
      </svg>
    </div>
  );
}
