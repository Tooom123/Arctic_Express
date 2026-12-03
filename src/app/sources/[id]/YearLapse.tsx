"use client";
/**
 * Time-lapse of a trend-sources run (owner: SHOW). The clock walks the run's span (months for one year, quarters for several); each trend appears at the
 * day its question was asked (D) and its right places (ground truth, dated before D) light up by what the agent did:
 * cited, opened, same site only, or missed. All numbers come from the recorded run file (see ../load.ts).
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Button } from "@astryxdesign/core/Button";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { HStack } from "@astryxdesign/core/HStack";
import { Slider } from "@astryxdesign/core/Slider";
import { Text } from "@astryxdesign/core/Text";
import { FinePrint, PageHeader } from "../../_components/PageHeader";
import { modelDisplay } from "../../_lib/format";
import type { CompareOption, PlaceState, SourcesView, ViewRow } from "../load";
import css from "./YearLapse.module.css";

const DURATION_MS = 25_000;
const DAY = 86_400_000;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** The clock's span, from the run's question dates: one year in 12 month columns, several years in quarter columns. */
interface Col {
  label: string;
  long: string;
  start: number; // days from span start
  end: number;
}
interface Span {
  start: number;
  days: number;
  cols: Col[];
  title: string;
  reveal: number; // clock days a question takes to light up after it starts
}
function spanOf(rows: ViewRow[]): Span {
  const years = rows.map((r) => Number(r.d.slice(0, 4))).filter((y) => Number.isFinite(y) && y > 1990);
  const y0 = years.length ? Math.min(...years) : 2024;
  const y1 = years.length ? Math.max(...years) : 2024;
  const start = Date.UTC(y0, 0, 1);
  const days = (Date.UTC(y1 + 1, 0, 1) - start) / DAY;
  const off = (t: number) => (t - start) / DAY;
  const cols: Col[] = [];
  if (y0 === y1) for (let m = 0; m < 12; m++) cols.push({ label: MONTHS[m]!, long: `${MONTHS_LONG[m]} ${y0}`, start: off(Date.UTC(y0, m, 1)), end: off(Date.UTC(y0, m + 1, 1)) });
  else
    for (let y = y0; y <= y1; y++)
      for (let q = 0; q < 4; q++) cols.push({ label: `Q${q + 1} ’${String(y).slice(2)}`, long: `Q${q + 1} ${y}`, start: off(Date.UTC(y, q * 3, 1)), end: off(Date.UTC(y, q * 3 + 3, 1)) });
  return { start, days, cols, title: y0 === y1 ? String(y0) : `${y0}–${y1}`, reveal: 12 * (days / 366) };
}
const colOf = (sp: Span, d: number) => {
  const i = sp.cols.findIndex((c) => d < c.end);
  return i < 0 ? sp.cols.length - 1 : i;
};
const dayOf = (sp: Span, iso: string) => (Date.parse(`${iso.slice(0, 10)}T00:00:00Z`) - sp.start) / DAY;
const fmtDay = (sp: Span, c: number) => {
  const d = new Date(sp.start + Math.min(sp.days - 1, Math.max(0, Math.floor(c))) * DAY);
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
  const span = useMemo(() => spanOf(initial.rows), [initial.rows]);
  const END = span.days;
  const [clock, setClock] = useState(END);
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
      setClock((c) => Math.min(END, c + (dt / DURATION_MS) * END));
    }, 33);
    return () => window.clearInterval(id);
  }, [playing, END]);
  useEffect(() => {
    if (playing && clock >= END) setPlaying(false);
  }, [playing, clock, END]);

  const replay = useCallback(() => {
    setSelected(null);
    setClock(0);
    setPlaying(true);
  }, []);
  const toggle = useCallback(() => {
    if (clock >= END) replay();
    else {
      setSelected(null);
      setPlaying((p) => !p);
    }
  }, [clock, replay, END]);

  const timed = useMemo(() => schedule(view.rows, span), [view.rows, span]);
  const s = view.summary;
  const ended = clock >= END;
  const phaseOf = (t: Timed) => (ended ? 1 : (clock - t.start) / span.reveal);
  const done = timed.filter((t) => phaseOf(t) >= 1).length;
  const active = timed.filter((t) => {
    const p = phaseOf(t);
    return p >= 0 && p < 1;
  });
  const live = active.at(-1);
  const liveQuery = live && live.row.queries.length ? live.row.queries[Math.min(live.row.queries.length - 1, Math.floor(phaseOf(live) * live.row.queries.length))] : null;
  const clockMonth = colOf(span, Math.min(END - 1, Math.floor(clock)));
  const monthsWith = [...new Set(timed.map((t) => t.month))].sort((a, b) => a - b);
  const autoMonth = ended ? (monthsWith.at(-1) ?? 0) : ([...monthsWith].reverse().find((m) => m <= clockMonth) ?? monthsWith[0] ?? 0);
  const focus = selected ?? autoMonth;
  const focusRows = timed.filter((t) => t.month === focus);
  const runLabel = [view.version != null ? `Version ${view.version}` : null, view.model ? modelDisplay(view.model) : null].filter(Boolean).join(" · ");
  const trendCount = new Set(view.rows.map((r) => r.trendId)).size;
  const scope = view.kind === "year" ? "2024 in monthly steps" : view.split ? (SPLIT[view.split] ?? view.split) : null;

  const cited = view.rows.reduce((a, r) => a + r.cited, 0);
  const valid = view.rows.reduce((a, r) => a + r.validCited, 0);

  return (
    <main className={`shell ${css.page}`}>
      <PageHeader page="Run" title={
          <>
            <span className="nowrap">Our agent in {span.title},</span>{" "}
            <span className="nowrap">
              finding where {trendCount} trend{trendCount === 1 ? "" : "s"} began
            </span>
          </>
        } />
      <dl className={css.stats}>
        <Stat label="Source score" value={s.sourceScore != null ? fmt1(s.sourceScore) : "—"} unit="out of 100" />
        <Stat label="Days ahead" value={s.leadDaysMedian != null ? String(s.leadDaysMedian) : "—"} unit="median, before mainstream" />
        <Stat label="Valid sources" value={String(valid)} unit={`of ${cited} cited`} />
      </dl>

      <section className={`aura ${css.stage}`} aria-label={`${span.title} time-lapse`}>
        <div className={`glass ${css.panel}`}>
          <div className={css.clockRow}>
            <div className={css.clock}>
              <span className={`num ${css.clockDate}`}>{fmtDay(span, ended ? END - 1 : clock)}</span>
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

          <MonthGrid span={span} timed={timed} clock={clock} phaseOf={phaseOf} focus={focus} onFocus={setSelected} />
          <div className={css.scrub}>
            <Slider
              label={`Date in ${span.title}`}
              isLabelHidden
              valueDisplay="none"
              min={0}
              max={END}
              step={1}
              value={Math.round(clock)}
              formatValue={(v) => fmtDay(span, v)}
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
                {span.cols[focus]?.long} · {focusRows.length} question{focusRows.length === 1 ? "" : "s"}
              </Text>
              <Legend />
            </div>
            <ol className={css.rows}>
              {focusRows.map((t) => (
                <TrendRow key={`${t.row.trendId}-${t.row.d}`} row={t.row} p={phaseOf(t)} />
              ))}
            </ol>
          </div>
        </div>
      </section>

      <FinePrint>
        <Text color="secondary">
          Each question is asked on the web as it was that day. It scores well when the agent finds the early pages that discussed the trend before it went mainstream.
        </Text>
        <Text color="secondary">
          Source score: 0 to 100, mean over the questions. 40% earliness-weighted recall of the right places (seen, opened, cited), 30% precision, 30% lead time.
        </Text>
        <Text color="secondary">
          Days ahead: days between the earliest valid source the agent cited and the day the trend went mainstream (M), median over the questions with a valid citation.
        </Text>
        <Text color="secondary">
          Valid sources: cited sources that are a right place of the dataset, or a page dated before the question that the judge found on topic.
          {s.precision != null ? ` ${Math.round(s.precision * 100)}% of cited sources were valid.` : ""} A source the agent never saw counts as invented
          {s.invented != null ? ` (${s.invented} in this run)` : ""}.
        </Text>
        <Text color="secondary">
          Grid: one chip per question, in the month (or quarter) it was asked; the bar and number are its source score. Click a column to see its questions.
        </Text>
        <Text color="secondary">
          Each row is one trend; every mark on its line is an early page that discussed it, placed by date. Besides cited, opened and missed, a half-filled dot means the agent only reached another page of the same site; the
          dashed line is the day the question was asked, and M the day the trend went mainstream.
        </Text>
        {view.diagnosis ? <Text color="secondary">{view.diagnosis}</Text> : null}
        <Text type="supporting" color="secondary">
          Recorded run <span className="mono">{view.runId}</span>
          {[runLabel, scope, `${s.questions} questions`, totalTrends ? `${view.rows.length} of ${totalTrends} trends in the dataset` : null].filter(Boolean).map((x) => ` · ${x}`)}
          {view.change ? ` · Method: ${view.change}` : ""}
        </Text>
      </FinePrint>
    </main>
  );
}

interface Timed {
  row: ViewRow;
  month: number;
  start: number; // clock day the question starts lighting up
}

/** Questions of the same month are staggered a little so they do not all light up on the same frame. */
function schedule(rows: ViewRow[], sp: Span): Timed[] {
  const byMonth = new Map<number, ViewRow[]>();
  for (const r of rows) {
    const m = colOf(sp, Math.max(0, dayOf(sp, r.d)));
    byMonth.set(m, [...(byMonth.get(m) ?? []), r]);
  }
  const out: Timed[] = [];
  const k = sp.days / 366;
  for (const [month, rs] of byMonth) {
    const step = Math.min(2 * k, (16 * k) / rs.length);
    rs.forEach((row, i) => out.push({ row, month, start: Math.max(0, dayOf(sp, row.d)) + i * step }));
  }
  return out.sort((a, b) => a.start - b.start);
}

/** x position (0..1) of a clock day on the equal-width columns. */
function monthX(sp: Span, c: number): number {
  if (c >= sp.days) return 1;
  const m = colOf(sp, Math.max(0, c));
  const col = sp.cols[m]!;
  const into = (c - col.start) / (col.end - col.start);
  return (m + Math.min(1, Math.max(0, into))) / sp.cols.length;
}

function MonthGrid({ span, timed, clock, phaseOf, focus, onFocus }: { span: Span; timed: Timed[]; clock: number; phaseOf: (t: Timed) => number; focus: number; onFocus: (m: number) => void }) {
  return (
    <div className={css.grid} style={{ gridTemplateColumns: `repeat(${span.cols.length}, minmax(0, 1fr))` }}>
      {span.cols.map((c, m) => {
        const name = c.label;
        const items = timed.filter((t) => t.month === m);
        const monthStart = c.start;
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
      <span className={css.playhead} style={{ left: `${monthX(span, clock) * 100}%` }} aria-hidden />
    </div>
  );
}

/** Three-dot key for the rows: what the agent did with each early page. The rest is in the fine print. */
function Legend() {
  const dots: [string, string][] = [
    ["cited", "found and cited"],
    ["opened", "opened, not cited"],
    ["missed", "missed"],
  ];
  return (
    <ul className={css.legendList} aria-label="Legend">
      {dots.map(([k, label]) => (
        <li key={k} className={css.legendItem}>
          <span className={css.legendGlyph} aria-hidden>
            <span className={`${css.dot} ${css[k]}`} />
          </span>
          {label}
        </li>
      ))}
    </ul>
  );
}

const fmt1 = (x: number) => (Number.isInteger(x) ? String(x) : x.toFixed(1));

function Stat({ label, value, unit }: { label: string; value: string; unit: string }) {
  return (
    <div className={css.stat}>
      <dt className={css.statLabel}>{label}</dt>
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
