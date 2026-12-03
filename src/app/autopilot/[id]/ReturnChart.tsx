"use client";
/** Small black-and-white return chart for the hidden-period comparison (owner: SHOW). Lines are % return from the starting capital. */
import { useEffect, useRef, useState } from "react";
import { shortDate } from "../../_lib/format";

export interface ChartSeries {
  key: string;
  cls: "line-proven" | "line-raw" | "line-market";
  label: string;
  points: { simDate: string; value: number }[];
}

const PAD = { top: 16, right: 64, bottom: 28, left: 52 };

function niceStep(span: number): number {
  const raw = span / 4;
  const p = Math.pow(10, Math.floor(Math.log10(raw || 1)));
  const n = raw / p;
  return (n < 1.5 ? 1 : n < 3.5 ? 2 : n < 7.5 ? 5 : 10) * p;
}

function signedPct(n: number, digits = 0): string {
  const s = Math.abs(n).toFixed(digits);
  return `${n > 0 ? "+" : n < 0 ? "−" : ""}${s}%`;
}

export function ReturnChart({ series, height = 240 }: { series: ChartSeries[]; height?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(800);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    setWidth(Math.max(320, Math.round(el.clientWidth)));
    const ro = new ResizeObserver((e) => setWidth(Math.max(320, Math.round(e[0].contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const lines = series
    .filter((s) => s.points.length > 1)
    .map((s) => {
      const start = s.points[0].value || 1;
      return { ...s, pcts: s.points.map((p) => ((p.value - start) / start) * 100) };
    });
  if (!lines.length) return null;

  const n = Math.max(...lines.map((l) => l.pcts.length));
  const all = lines.flatMap((l) => l.pcts).concat(0);
  let lo = Math.min(...all);
  let hi = Math.max(...all);
  if (hi - lo < 2) {
    hi += 1;
    lo -= 1;
  }
  const step = niceStep(hi - lo);
  lo = Math.floor(lo / step) * step;
  hi = Math.ceil(hi / step) * step;
  const ticks: number[] = [];
  for (let t = lo; t <= hi + 1e-9; t += step) ticks.push(Math.round(t * 1000) / 1000);

  const iw = width - PAD.left - PAD.right;
  const ih = height - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (n > 1 ? (i / (n - 1)) * iw : 0);
  const y = (v: number) => PAD.top + ((hi - v) / (hi - lo)) * ih;
  const dates = lines.reduce((a, b) => (b.points.length > a.points.length ? b : a)).points;

  // End labels: keep them apart vertically.
  const ends = lines
    .map((l) => ({ key: l.key, label: l.label, cls: l.cls, v: l.pcts[l.pcts.length - 1], i: l.pcts.length - 1, y: y(l.pcts[l.pcts.length - 1]) }))
    .sort((a, b) => a.y - b.y);
  for (let k = 1; k < ends.length; k++) if (ends[k].y - ends[k - 1].y < 18) ends[k].y = ends[k - 1].y + 18;

  return (
    <div className="chart" ref={ref}>
      <svg width={width} height={height} role="img" aria-label={lines.map((l) => `${l.label} ${signedPct(l.pcts[l.pcts.length - 1], 2)}`).join(", ")}>
        {ticks.map((t) => (
          <g key={t}>
            <line className="grid-line" x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} style={t === 0 ? { stroke: "var(--color-text-secondary)", opacity: 0.4 } : undefined} />
            <text className="axis" x={PAD.left - 12} y={y(t) + 4} textAnchor="end">
              {signedPct(t, step < 1 ? 1 : 0)}
            </text>
          </g>
        ))}
        <text className="axis" x={PAD.left} y={height - 6}>
          {shortDate(dates[0].simDate)}
        </text>
        <text className="axis" x={width - PAD.right} y={height - 6} textAnchor="end">
          {shortDate(dates[dates.length - 1].simDate)}
        </text>
        {lines.map((l) => (
          <path key={l.key} className={l.cls} d={l.pcts.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join("")} />
        ))}
        {ends.map((e) => (
          <g key={e.key}>
            <circle cx={x(e.i)} cy={y(e.v)} r={e.cls === "line-proven" ? 4 : 3} style={{ fill: e.cls === "line-proven" ? "var(--color-text-primary)" : "var(--color-text-secondary)" }} />
            <text className="end-label" x={x(e.i) + 10} y={e.y + 4} style={{ fill: e.cls === "line-proven" ? "var(--color-text-primary)" : "var(--color-text-secondary)" }}>
              {e.label === "Buy and hold" ? "Market" : e.label} {signedPct(e.v, 1)}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}
