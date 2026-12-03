"use client";
/**
 * One real past trend drawn as a timeline (owner: SHOW): the dated early places (one row per source type) before
 * the mainstream date M (Wikipedia pageview jump). Only recorded numbers: no pageview curve is drawn because the
 * ground truth stores the peak and the baseline, not a daily series.
 */
import { useMemo, useState } from "react";
import s from "./TrendTimeline.module.css";

export interface TimelinePlace {
  url: string;
  domain: string;
  type: string;
  capturedAt: string;
  leadDays: number;
  title?: string;
}

/** A recorded agent run on the same trend: which early places it found, and the day it was asked. */
export interface TimelineAgent {
  label: string; // e.g. "A recorded agent (v3, DeepSeek 4.1 Flash)"
  askedOn: string; // D, YYYY-MM-DD
  found: string[]; // urls of the places it cited or opened
}

export interface TimelineTrend {
  label: string;
  mainstreamDate: string;
  peak7DayMeanViews?: number;
  baselineViews?: number;
}

const TYPE_ORDER = ["forum", "reddit", "hn", "github", "blog", "paper", "social", "web", "news"];
const TYPE_LABEL: Record<string, string> = {
  forum: "Forums",
  reddit: "Reddit",
  hn: "Hacker News",
  github: "GitHub",
  blog: "Blogs",
  paper: "Papers",
  social: "Social",
  web: "Web pages",
  news: "News",
};

const DAY = 86_400_000;
const W = 1040;
const LEFT = 112;
const RIGHT = 150;
const TOP = 64;
const ROW = 44;

const fmt = (t: number, withDay = true) =>
  new Date(t).toLocaleDateString("en-US", { month: "short", day: withDay ? "numeric" : undefined, year: "numeric", timeZone: "UTC" });

function Mark({ type, x, y, first }: { type: string; x: number; y: number; first: boolean }) {
  const cls = first ? `${s.mark} ${s.first}` : s.mark;
  const hollow = ["web", "blog", "paper"].includes(type);
  const style = hollow && !first ? { fill: "var(--color-background-body)" } : undefined;
  switch (type) {
    case "news":
    case "web":
      return <circle className={cls} style={style} cx={x} cy={y} r={6} />;
    case "blog":
    case "forum":
      return <rect className={cls} style={style} x={x - 5.5} y={y - 5.5} width={11} height={11} />;
    case "reddit":
    case "paper":
      return <rect className={cls} style={style} x={x - 5} y={y - 5} width={10} height={10} transform={`rotate(45 ${x} ${y})`} />;
    default:
      return <path className={cls} style={style} d={`M${x} ${y - 7}L${x + 6.5} ${y + 5}L${x - 6.5} ${y + 5}Z`} />;
  }
}

export function TrendTimeline({ trend, places, agent }: { trend: TimelineTrend; places: TimelinePlace[]; agent?: TimelineAgent }) {
  const sorted = useMemo(() => [...places].sort((a, b) => a.capturedAt.localeCompare(b.capturedAt)), [places]);
  const [active, setActive] = useState<number | null>(null);

  if (!sorted.length) return <p className={s.empty}>No dated places recorded for this trend yet.</p>;

  const types = TYPE_ORDER.filter((t) => sorted.some((p) => p.type === t)).concat(
    [...new Set(sorted.map((p) => p.type))].filter((t) => !TYPE_ORDER.includes(t)),
  );
  const m = Date.parse(`${trend.mainstreamDate}T00:00:00Z`);
  const t0 = Date.parse(sorted[0].capturedAt);
  const span = m - t0;
  const t1 = m + span * 0.06;
  const x = (t: number) => LEFT + ((t - t0) / (t1 - t0)) * (W - LEFT - RIGHT);
  const H = TOP + types.length * ROW + 56;
  const axisY = TOP + types.length * ROW + 8;
  const xm = x(m);
  const leadDays = Math.round(span / DAY);
  const found = new Set(agent?.found ?? []);
  const xd = agent ? x(Date.parse(`${agent.askedOn}T00:00:00Z`)) : 0;
  const hits = sorted.filter((p) => found.has(p.url));
  const firstHit = hits[0];

  // Month ticks: every 2 or 3 months depending on span.
  const ticks: number[] = [];
  const stepMonths = span > 300 * DAY ? 3 : span > 120 * DAY ? 2 : 1;
  const d = new Date(t0);
  let cur = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1);
  while (cur < m - 20 * DAY) {
    ticks.push(cur);
    const c = new Date(cur);
    cur = Date.UTC(c.getUTCFullYear(), c.getUTCMonth() + stepMonths, 1);
  }

  const shown = active ?? 0;
  const sp = sorted[shown];
  const firstY = TOP + types.indexOf(sorted[0].type) * ROW + ROW / 2;

  return (
    <figure className={s.figure}>
      <svg viewBox={`0 0 ${W} ${H}`} className={s.svg} role="img" aria-label={`${trend.label}: ${sorted.length} early places, first one ${leadDays} days before it went mainstream`}>
        {/* lead-time bracket */}
        <g className={s.lead}>
          <line x1={x(t0)} x2={xm} y1={22} y2={22} />
          <line x1={x(t0)} x2={x(t0)} y1={16} y2={28} />
          <line x1={xm} x2={xm} y1={16} y2={28} />
          <rect x={(x(t0) + xm) / 2 - 118} y={10} width={236} height={24} rx={12} className={s.leadPill} />
          <text x={(x(t0) + xm) / 2} y={26.5} textAnchor="middle" className={s.leadText}>
            First signal {leadDays} days before
          </text>
        </g>

        {types.map((t, i) => {
          const y = TOP + i * ROW + ROW / 2;
          return (
            <g key={t}>
              <line x1={LEFT - 8} x2={xm} y1={y} y2={y} className={s.rowLine} />
              <text x={0} y={y + 4} className={s.rowLabel}>
                {TYPE_LABEL[t] ?? t}
              </text>
            </g>
          );
        })}

        {ticks.map((t) => (
          <g key={t}>
            <line x1={x(t)} x2={x(t)} y1={axisY - 4} y2={axisY + 2} className={s.tick} />
            <text x={x(t)} y={axisY + 20} textAnchor="middle" className={s.axisText}>
              {fmt(t, false)}
            </text>
          </g>
        ))}
        <line x1={LEFT - 8} x2={W - 8} y1={axisY - 4} y2={axisY - 4} className={s.axis} />

        {agent && (
          <g className={s.later}>
            <line x1={xd} x2={xd} y1={TOP - 14} y2={axisY - 4} className={s.dLine} />
            <text x={xd - 8} y={axisY + 20} textAnchor="end" className={s.axisText}>
              asked
            </text>
          </g>
        )}
        {/* mainstream marker */}
        <line x1={xm} x2={xm} y1={TOP - 14} y2={axisY - 4} className={`${s.mLine} ${s.mIn}`} />
        <text x={xm + 12} y={TOP + 2} className={s.mTitle}>
          Mainstream
        </text>
        <text x={xm + 12} y={TOP + 20} className={s.mText}>
          {fmt(m)}
        </text>
        {trend.peak7DayMeanViews ? (
          <>
            <text x={xm + 12} y={TOP + 46} className={s.mNum}>
              {trend.peak7DayMeanViews.toLocaleString("en-US")}
            </text>
            <text x={xm + 12} y={TOP + 64} className={s.mText}>
              Wikipedia views/day
            </text>
            <text x={xm + 12} y={TOP + 80} className={s.mText}>
              at peak (7-day mean)
            </text>
            {!!trend.baselineViews && (
              <text x={xm + 12} y={TOP + 100} className={s.mText}>
                up from {trend.baselineViews.toLocaleString("en-US")}/day
              </text>
            )}
          </>
        ) : null}

        {sorted.map((p, i) => {
          const px = x(Date.parse(p.capturedAt));
          const y = TOP + types.indexOf(p.type) * ROW + ROW / 2;
          const delay = ((px - LEFT) / (xm - LEFT)) * 1.1;
          return (
            <g
              key={p.url}
              className={`${s.dot} ${active === i ? s.on : ""}`}
              style={{ animationDelay: `${delay.toFixed(2)}s` }}
              tabIndex={0}
              role="button"
              aria-label={`${p.title ?? p.domain}, ${p.domain}, ${fmt(Date.parse(p.capturedAt))}, ${p.leadDays} days before mainstream`}
              onMouseEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
              onMouseLeave={() => setActive(null)}
              onBlur={() => setActive(null)}
            >
              <title>{`${p.title ?? p.domain}\n${p.domain} · ${fmt(Date.parse(p.capturedAt))}`}</title>
              <circle cx={px} cy={y} r={14} className={s.hit} />
              {agent && found.has(p.url) && <circle cx={px} cy={y} r={11} className={s.foundHalo} />}
              <g className={agent && !found.has(p.url) ? s.missed : undefined}>
                <Mark type={p.type} x={px} y={y} first={!agent && i === 0} />
              </g>
            </g>
          );
        })}
        {!agent && <circle cx={x(t0)} cy={firstY} r={13} className={s.firstRing} />}
      </svg>
      {agent && (
        <p className={s.agentLine}>
          <span className={s.agentKey} aria-hidden />
          {agent.label} found <strong>{hits.length} of {sorted.length}</strong> early places
          {firstHit ? `, the first one ${Math.round((m - Date.parse(firstHit.capturedAt)) / DAY)} days ahead` : ""}. Grey = missed.
        </p>
      )}
      <figcaption className={s.caption}>
        <span className={s.capMeta}>
          {active === null ? "First signal" : `${sp.leadDays} days before`} · {sp.domain} · {fmt(Date.parse(sp.capturedAt))}
        </span>
        <a href={sp.url} target="_blank" rel="noreferrer" className={s.capTitle}>
          {sp.title ?? sp.url}
        </a>
      </figcaption>
    </figure>
  );
}
