"use client";
/**
 * Home hero chart (owner: SHOW): one row of dots on a time axis. Grey = an early page that existed at that date
 * (ground truth), lime = found by a recorded agent run. A vertical line marks the day the trend went mainstream.
 * Dots appear in time order, then the line, then the agent's hits light up.
 */
import s from "./SignalStrip.module.css";

export interface StripPlace {
  url: string;
  capturedAt: string;
  found: boolean;
  title?: string;
  domain: string;
}

const W = 1040;
const L = 16;
const R = 210;
const LANE = 18;
const DAY = 86_400_000;
const fmt = (t: number, day = true) =>
  new Date(t).toLocaleDateString("en-US", { month: "short", day: day ? "numeric" : undefined, year: "numeric", timeZone: "UTC" });

export function SignalStrip({ label, mainstreamDate, places }: { label: string; mainstreamDate: string; places: StripPlace[] }) {
  const sorted = [...places].sort((a, b) => a.capturedAt.localeCompare(b.capturedAt));
  if (!sorted.length) return null;
  const m = Date.parse(`${mainstreamDate}T00:00:00Z`);
  const t0 = Date.parse(sorted[0].capturedAt) - 10 * DAY;
  const x = (t: number) => L + ((t - t0) / (m - t0)) * (W - L - R);

  // stack dots that would overlap into lanes above the axis
  const lanesEnd: number[] = [];
  const dots = sorted.map((p) => {
    const px = x(Date.parse(p.capturedAt));
    let lane = lanesEnd.findIndex((end) => end < px - 14);
    if (lane < 0) {
      lane = lanesEnd.length;
      lanesEnd.push(px);
    } else lanesEnd[lane] = px;
    return { ...p, px, lane };
  });
  const lanes = Math.max(1, lanesEnd.length);
  const axisY = 28 + lanes * LANE;
  const H = axisY + 34;
  const xm = x(m);

  const ticks: number[] = [];
  const span = m - t0;
  const step = span > 300 * DAY ? 3 : span > 120 * DAY ? 2 : 1;
  const d = new Date(t0);
  for (let cur = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1); cur < m - 25 * DAY; ) {
    ticks.push(cur);
    const c = new Date(cur);
    cur = Date.UTC(c.getUTCFullYear(), c.getUTCMonth() + step, 1);
  }

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={s.svg} role="img" aria-label={`${sorted.length} early pages before ${label} went mainstream`}>
      <line x1={L} x2={xm} y1={axisY} y2={axisY} className={s.axis} />
      {ticks.map((t) => (
        <text key={t} x={x(t)} y={axisY + 24} textAnchor="middle" className={s.tick}>
          {fmt(t, false)}
        </text>
      ))}
      {dots.map((p) => {
        const cy = axisY - 14 - p.lane * LANE;
        const delay = ((p.px - L) / (xm - L)) * 1.1;
        return (
          <g key={p.url} className={s.dotIn} style={{ animationDelay: `${delay.toFixed(2)}s` }}>
            <title>{`${p.title ?? p.domain}\n${p.domain} · ${fmt(Date.parse(p.capturedAt))}${p.found ? "\nfound by the agent" : ""}`}</title>
            <circle cx={p.px} cy={cy} r={6.5} className={s.dot} />
            {p.found && <circle cx={p.px} cy={cy} r={7.5} className={s.hit} />}
          </g>
        );
      })}
      <g className={s.lineIn}>
        <line x1={xm} x2={xm} y1={6} y2={axisY + 6} className={s.mLine} />
        <text x={xm + 12} y={axisY - 6} className={s.mLabel}>
          {label} went mainstream
        </text>
        <text x={xm + 12} y={axisY + 14} className={s.mDate}>
          {fmt(m)}
        </text>
      </g>
    </svg>
  );
}
