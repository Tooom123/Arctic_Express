"use client";
/**
 * Year time-lapse of a trend-sources run (owner: SHOW). The clock walks 2024 month by month; each trend appears at the
 * day its question was asked (D) and its right places (ground truth, dated before D) light up by what the agent did:
 * cited, opened, same site only, or missed. All numbers come from the recorded run file (see ../load.ts).
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { HStack } from "@astryxdesign/core/HStack";
import { Slider } from "@astryxdesign/core/Slider";
import { Text } from "@astryxdesign/core/Text";
import { Tooltip } from "@astryxdesign/core/Tooltip";
import { modelDisplay } from "../../_lib/format";
import type { CompareOption, PlaceState, SourcesView, ViewRow } from "../load";
import css from "./YearLapse.module.css";

const YEAR = 2024;
const YEAR_START = Date.UTC(YEAR, 0, 1);
const YEAR_DAYS = 366; // 2024 is a leap year
const DURATION_MS = 25_000;
const REVEAL_DAYS = 12; // clock days a question takes to light up after it starts
const DAY = 86_400_000;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const dayOf = (iso: string) => (Date.parse(`${iso.slice(0, 10)}T00:00:00Z`) - YEAR_START) / DAY;
const fmtDay = (c: number) => {
  const d = new Date(YEAR_START + Math.min(YEAR_DAYS - 1, Math.max(0, Math.floor(c))) * DAY);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
};
const fmtDate = (iso: string, withDay = true) => {
  const d = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  return withDay ? `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}` : `${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
};
const SPLIT: Record<string, string> = {
  design: "design trends, used while building the agent",
  heldout: "held-out trends, never seen while building the agent",
};
const STATE_LABEL: Record<PlaceState, string> = {
  cited: "cited",
  opened: "opened, not cited",
  domain: "same site only",
  seen: "seen in results only",
  missed: "missed",
};

export function YearLapse({ view: initial, options, totalTrends }: { view: SourcesView; options?: CompareOption[] | null; totalTrends?: number | null }) {
  // v1 against the best version on the same trends: switching swaps the run, the clock keeps going
  const [pick, setPick] = useState(() => String(Math.max(0, options?.findIndex((o) => o.view.runId === initial.runId) ?? 0)));
  const view = options?.[Number(pick)]?.view ?? initial;
  const [clock, setClock] = useState(YEAR_DAYS);
  const [playing, setPlaying] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);

  // first paint = the end state (no flash for reduced motion); then play unless reduced motion
  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reduced) {
      setClock(0);
      setPlaying(true);
    }
  }, []);

  // a timer, not requestAnimationFrame: keeps playing in background tabs and in headless capture
  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      const dt = now - last;
      last = now;
      setClock((c) => Math.min(YEAR_DAYS, c + (dt / DURATION_MS) * YEAR_DAYS));
    }, 33);
    return () => window.clearInterval(id);
  }, [playing]);
  useEffect(() => {
    if (playing && clock >= YEAR_DAYS) setPlaying(false);
  }, [playing, clock]);

  const replay = useCallback(() => {
    setSelected(null);
    setClock(0);
    setPlaying(true);
  }, []);
  const toggle = useCallback(() => {
    if (clock >= YEAR_DAYS) replay();
    else {
      setSelected(null);
      setPlaying((p) => !p);
    }
  }, [clock, replay]);

  const timed = useMemo(() => schedule(view.rows), [view.rows]);
  const s = view.summary;
  const ended = clock >= YEAR_DAYS;
  const phaseOf = (t: Timed) => (ended ? 1 : (clock - t.start) / REVEAL_DAYS);
  const done = timed.filter((t) => phaseOf(t) >= 1).length;
  const active = timed.filter((t) => {
    const p = phaseOf(t);
    return p >= 0 && p < 1;
  });
  const live = active.at(-1);
  const liveQuery = live && live.row.queries.length ? live.row.queries[Math.min(live.row.queries.length - 1, Math.floor(phaseOf(live) * live.row.queries.length))] : null;
  const clockMonth = new Date(YEAR_START + Math.min(YEAR_DAYS - 1, Math.floor(clock)) * DAY).getUTCMonth();
  const monthsWith = [...new Set(timed.map((t) => t.month))].sort((a, b) => a - b);
  const autoMonth = ended ? (monthsWith.at(-1) ?? 0) : ([...monthsWith].reverse().find((m) => m <= clockMonth) ?? monthsWith[0] ?? 0);
  const focus = selected ?? autoMonth;
  const focusRows = timed.filter((t) => t.month === focus);
  const runLabel = [view.version != null ? `Version ${view.version}` : null, view.model ? modelDisplay(view.model) : null].filter(Boolean).join(" · ");
  const trendCount = new Set(view.rows.map((r) => r.trendId)).size;
  const scope = view.kind === "year" ? "2024 in monthly steps" : view.split ? (SPLIT[view.split] ?? view.split) : null;

  return (
    <main className="shell">
      <header className={css.head}>
        <div className={css.title}>
          <Text type="supporting" color="secondary">
            Trend sources · recorded run <span className="mono">{view.runId}</span>
          </Text>
          <Heading level={1}>
            Our research agent, sent back to {monthsWith.length === 1 ? "one month" : `${monthsWith.length} months`} of {YEAR}, searching for where {trendCount} trend{trendCount === 1 ? "" : "s"} started.
          </Heading>
          <Text color="secondary">
            Each question is asked on the web as it was that day. It scores well when the agent finds the early pages that discussed the trend before it went mainstream.
          </Text>
          <Text type="supporting" color="secondary">
            {[runLabel, scope, `${s.questions} questions`].filter(Boolean).join(" · ")}
          </Text>
          {totalTrends ? (
            <Text type="supporting" color="secondary">
              <span className="num">
                {view.rows.length} of {totalTrends}
              </span>{" "}
              trends in the dataset are in this run.
            </Text>
          ) : null}
          {view.change ? (
            <Text type="supporting" color="secondary">
              Method: {view.change}
            </Text>
          ) : null}
        </div>
        <dl className={css.stats}>
          <Stat
            label="Source score"
            tip="0 to 100. 40% earliness-weighted recall of the right places (seen, opened, cited), 30% precision, 30% lead time. Mean over the questions."
            value={s.sourceScore != null ? fmt1(s.sourceScore) : "—"}
            unit="/ 100"
          />
          <Stat
            label="Median lead time"
            tip="Days between the earliest valid source the agent cited and the day the trend went mainstream (M). Median over the questions with a valid citation."
            value={s.leadDaysMedian != null ? String(s.leadDaysMedian) : "—"}
            unit="days before mainstream"
          />
          <Stat
            label="Precision"
            tip="Valid cited sources / cited sources. Valid = a right place of the dataset, or a page dated before the question that the judge found on topic. A source the agent never saw counts as invented."
            value={s.precision != null ? String(Math.round(s.precision * 100)) : "—"}
            unit="% of cited sources were valid"
          />
        </dl>
      </header>

      <section className={`aura ${css.stage}`} aria-label="2024 time-lapse">
        <div className={`glass ${css.panel}`}>
          <div className={css.clockRow}>
            <div className={css.clock}>
              <span className={`num ${css.clockDate}`}>{fmtDay(ended ? YEAR_DAYS - 1 : clock)}</span>
              <span className={css.live} aria-live="off">
                {liveQuery ? (
                  <>
                    <span className={css.liveDot} aria-hidden />
                    {live!.row.label}: searching <q>{liveQuery}</q>
                  </>
                ) : (
                  <span className="num">
                    {done} of {timed.length} questions scored
                  </span>
                )}
              </span>
            </div>
            <HStack gap={2} vAlign="center" wrap="wrap">
              {options && options.length === 2 ? (
                <SegmentedControl label="Agent version" size="sm" value={pick} onChange={(v: string) => setPick(v)}>
                  {options.map((o, i) => (
                    <SegmentedControlItem key={o.view.runId} value={String(i)} label={o.label} />
                  ))}
                </SegmentedControl>
              ) : null}
              {ended ? null : <Button size="sm" variant="secondary" label={playing ? "Pause" : "Play"} onClick={toggle} />}
              <Button size="sm" variant={ended ? "secondary" : "ghost"} label="Replay" onClick={replay} />
            </HStack>
          </div>

          <Text type="supporting" color="secondary">
            One chip per question, in the month it was asked. The bar and number are its source score out of 100. Click a month to see its questions.
          </Text>
          <MonthGrid timed={timed} clock={clock} phaseOf={phaseOf} focus={focus} onFocus={setSelected} />
          <div className={css.scrub}>
            <Slider
              label="Date in 2024"
              isLabelHidden
              valueDisplay="none"
              min={0}
              max={YEAR_DAYS}
              step={1}
              value={Math.round(clock)}
              formatValue={(v) => fmtDay(v)}
              onChange={(v: number) => {
                setPlaying(false);
                setSelected(null);
                setClock(v);
              }}
              width="100%"
            />
          </div>

          <div className={css.focus}>
            <div className={css.focusHead}>
              <Text weight="semibold">
                {MONTHS_LONG[focus]} {YEAR} · {focusRows.length} question{focusRows.length === 1 ? "" : "s"}
              </Text>
            </div>
            <Legend />
            <ol className={css.rows}>
              {focusRows.map((t) => (
                <TrendRow key={`${t.row.trendId}-${t.row.d}`} row={t.row} p={phaseOf(t)} />
              ))}
            </ol>
          </div>
        </div>
      </section>

      {view.diagnosis ? (
        <p className={css.diagnosis}>
          <Text>{view.diagnosis}</Text>
        </p>
      ) : null}
    </main>
  );
}

const MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

interface Timed {
  row: ViewRow;
  month: number;
  start: number; // clock day the question starts lighting up
}

/** Questions of the same month are staggered a little so they do not all light up on the same frame. */
function schedule(rows: ViewRow[]): Timed[] {
  const byMonth = new Map<number, ViewRow[]>();
  for (const r of rows) {
    const d = Math.max(0, dayOf(r.d));
    const m = d >= YEAR_DAYS ? 11 : new Date(YEAR_START + Math.floor(d) * DAY).getUTCMonth();
    byMonth.set(m, [...(byMonth.get(m) ?? []), r]);
  }
  const out: Timed[] = [];
  for (const [month, rs] of byMonth) {
    const step = Math.min(2, 16 / rs.length);
    rs.forEach((row, i) => out.push({ row, month, start: Math.max(0, dayOf(row.d)) + i * step }));
  }
  return out.sort((a, b) => a.start - b.start);
}

/** x position (0..1) of a clock day on the 12 equal month columns. */
function monthX(c: number): number {
  if (c >= YEAR_DAYS) return 1;
  const d = new Date(YEAR_START + Math.max(0, c) * DAY);
  const m = d.getUTCMonth();
  const days = new Date(Date.UTC(YEAR, m + 1, 0)).getUTCDate();
  const into = (c - (Date.UTC(YEAR, m, 1) - YEAR_START) / DAY) / days;
  return (m + Math.min(1, Math.max(0, into))) / 12;
}

function MonthGrid({ timed, clock, phaseOf, focus, onFocus }: { timed: Timed[]; clock: number; phaseOf: (t: Timed) => number; focus: number; onFocus: (m: number) => void }) {
  return (
    <div className={css.grid}>
      {MONTHS.map((name, m) => {
        const items = timed.filter((t) => t.month === m);
        const monthStart = (Date.UTC(YEAR, m, 1) - YEAR_START) / DAY;
        return (
          <div key={name} className={`${css.col} ${focus === m ? css.colFocus : ""} ${clock >= monthStart ? css.colPast : ""}`}>
            <button type="button" className={css.colHead} onClick={() => onFocus(m)} aria-pressed={focus === m} disabled={!items.length}>
              <span>{name}</span>
              {items.length ? <span className="num">{items.length}</span> : null}
            </button>
            <div className={css.chips}>
              {items.map((t) => {
                const p = phaseOf(t);
                const st = p < 0 ? css.chipUpcoming : p < 1 ? css.chipActive : css.chipDone;
                return (
                  <span key={`${t.row.trendId}-${t.row.d}`} className={`${css.chip} ${st}`} title={`${t.row.label}: source score ${t.row.sourceScore}`}>
                    {p >= 1 ? <span className={css.chipFill} style={{ width: `${t.row.sourceScore}%` }} /> : null}
                    <span className={css.chipLabel}>{t.row.label}</span>
                    {p >= 1 ? <span className={`num ${css.chipScore}`}>{t.row.sourceScore}</span> : null}
                  </span>
                );
              })}
            </div>
          </div>
        );
      })}
      <span className={css.playhead} style={{ left: `${monthX(clock) * 100}%` }} aria-hidden />
    </div>
  );
}

/** Plain-words key for the rows below: what each mark on a trend's line means. */
function Legend() {
  const dots: [string, string][] = [
    ["cited", "found and cited by the agent"],
    ["opened", "found: opened, not cited"],
    ["domain", "same site only"],
    ["missed", "missed"],
  ];
  return (
    <div className={css.legend} aria-label="Legend">
      <Text type="supporting" color="secondary">
        Each row is one trend. Every mark on its line is an early page that discussed it, placed by date:
      </Text>
      <ul className={css.legendList}>
        {dots.map(([k, label]) => (
          <li key={k} className={css.legendItem}>
            <span className={css.legendGlyph} aria-hidden>
              <span className={`${css.dot} ${css[k]}`} />
            </span>
            {label}
          </li>
        ))}
        <li className={css.legendItem}>
          <span className={css.legendGlyph} aria-hidden>
            <span className={css.keyAsked} />
          </span>
          day the question was asked
        </li>
        <li className={css.legendItem}>
          <span className={css.legendGlyph} aria-hidden>
            <span className={css.keyMainstream} />
          </span>
          M = the day the trend went mainstream
        </li>
      </ul>
    </div>
  );
}

const fmt1 = (x: number) => (Number.isInteger(x) ? String(x) : x.toFixed(1));

function Stat({ label, tip, value, unit }: { label: string; tip: string; value: string; unit: string }) {
  return (
    <div className={css.stat}>
      <dt>
        <Tooltip content={tip} placement="below">
          <span className={css.statLabel} tabIndex={0}>
            {label}
          </span>
        </Tooltip>
      </dt>
      <dd>
        <span className={`num ${css.statValue}`}>{value}</span>
        <span className={css.statUnit}>{unit}</span>
      </dd>
    </div>
  );
}

function TrendRow({ row, p }: { row: ViewRow; p: number }) {
  const phase = p < 0 ? "upcoming" : p < 1 ? "active" : "done";
  // the row's own axis: earliest right place → mainstream date M
  const mT = Date.parse(`${row.m}T00:00:00Z`);
  const dT = Date.parse(`${row.d}T00:00:00Z`);
  const t0 = row.places.length ? Date.parse(`${row.places[0]!.at}T00:00:00Z`) : dT - 30 * DAY;
  const span = Math.max(DAY, mT - t0);
  const pos = (t: number) => `${3 + Math.min(1, Math.max(0, (t - t0) / span)) * 94}%`;
  const n = row.places.length;
  const lit = phase === "done" ? n : phase === "active" ? Math.floor(p * 1.25 * n) : 0;
  const byState = (k: PlaceState) => row.places.filter((x) => x.s === k).length;

  return (
    <li className={`${css.row} ${css[phase]}`}>
      <div className={css.rowLabel}>
        <span className={css.trend}>{row.label}</span>
        <span className={css.meta}>
          {row.domain ? `${row.domain} · ` : ""}asked {fmtDate(row.d)}
        </span>
      </div>
      <div className={css.axis} role="img" aria-label={`${row.label}: ${n} right places before ${fmtDate(row.d)}; ${byState("cited")} cited, ${byState("opened")} opened, ${byState("domain")} same site only, ${byState("missed") + byState("seen")} missed.`}>
        <span className={css.axisLine} />
        <span className={css.axisStart}>{row.places.length ? fmtDate(row.places[0]!.at, false) : ""}</span>
        <span className={css.dMark} style={{ left: pos(dT) }} title={`Question asked ${fmtDate(row.d)}`} />
        <span className={css.mMark} style={{ left: pos(mT) }}>
          <span className={css.mLabel}>M</span>
        </span>
        {phase !== "upcoming"
          ? row.places.map((pl, i) => {
              const on = i < lit;
              return (
                <span
                  key={pl.url}
                  className={`${css.dot} ${css.placeDot} ${on ? css[pl.s === "seen" ? "missed" : pl.s] : css.pending}`}
                  style={{ left: pos(Date.parse(`${pl.at}T00:00:00Z`)) }}
                  title={`${pl.title ?? pl.url}\n${fmtDate(pl.at)} · ${STATE_LABEL[pl.s]}`}
                />
              );
            })
          : null}
      </div>
      <div className={css.rowLead}>
        {phase === "done" ? (
          row.leadDays != null ? (
            <>
              <span className={`num ${css.big}`}>{row.leadDays}</span>
              <span className={css.small}>days early</span>
            </>
          ) : (
            <span className={css.small}>no valid source</span>
          )
        ) : null}
      </div>
      <div className={css.rowScore}>
        {phase === "done" ? (
          <>
            <span className={`num ${css.big}`}>{row.sourceScore}</span>
            <span className={css.small}>score</span>
          </>
        ) : null}
      </div>
    </li>
  );
}
