/**
 * Improvement (owner: SHOW): does fixing the agent actually help? One huge number (best version vs v1), one line, one
 * bar chart per version (winner in lime), one trend before/after as two cards. Everything else (per-version changes,
 * tests, confidence intervals) lives in "How we measure this". When the scale evaluation (trends never used to design the
 * fixes) lands in data/demo/improvement.json, the page switches to it. Every number comes from the data files (./data.ts).
 */
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { FinePrint, PageHeader } from "../_components/PageHeader";
import { loadImprovement, type BeforeAfter, type Headline, type ScaleHeadline } from "./data";
import css from "./Improvement.module.css";

export const metadata = { title: "Improvement — Creemable.ai" };
export const dynamic = "force-dynamic";

const f1 = (x: number) => x.toFixed(1);
const signed = (x: number) => `${x > 0 ? "+" : x < 0 ? "−" : "±"}${Math.abs(x).toFixed(1)}`;
const pStr = (p: number) => (p < 0.001 ? "p < 0.001" : `p = ${p < 0.1 ? p.toFixed(3) : p.toFixed(2)}`);
const runs = (n: number) => `${n} run${n === 1 ? "" : "s"}`;
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

interface Bar {
  v: number;
  mean: number;
  ci: number | null;
}

export default function ImprovementPage() {
  const data = loadImprovement();
  if (!data || !data.versions.length) {
    return (
      <main className="shell">
        <EmptyState title="The improvement runs are in progress" description="Each agent version is run several times on the same trends, then on trends never used to design it. The results appear as soon as the first report is recorded." headingLevel={1} />
      </main>
    );
  }
  const { versions, headline, single, beforeAfter, scale } = data;

  // The headline: the scale evaluation (unseen trends) when it exists, else the design-set result.
  // Rule (lead): a partial, non-significant scale result never takes the headline; it shows as a secondary line.
  const scaleLeads = !!scale && scale.delta > 0 && scale.significant;
  let hero: { delta: number; best: number; base: number; line: string; significant: boolean; p: number } | null = scale && (scaleLeads || !headline)
    ? { delta: scale.delta, best: scale.version, base: 1, line: `v1 → v${scale.version}, on ${scale.trends.toLocaleString("en-US")} trends it had never seen`, significant: scale.delta > 0 && scale.significant, p: scale.p }
    : headline
      ? {
          delta: headline.delta,
          best: headline.best,
          base: headline.base,
          line:
            headline.split === "heldout"
              ? `v${headline.base} → v${headline.best}, on ${headline.trends ?? ""} trends it had never seen`
              : `Source score, v${headline.base} → v${headline.best}, on the same ${headline.trends ?? ""} trends`,
          significant: headline.delta > 0 && headline.p < 0.05,
          p: headline.p,
        }
      : null;

  // The report's own headline block wins over anything recomputed from rows (rows can hold partial held-out runs).
  const rep = data.unseen;
  if (rep.scoreUnseen?.significant && rep.scoreUnseen.delta > 0) {
    hero = { delta: rep.scoreUnseen.delta, best: hero?.best ?? 4, base: 1, line: `v1 → v${hero?.best ?? 4}, on ${rep.scoreUnseen.trends} trends it had never seen`, significant: true, p: rep.scoreUnseen.p ?? 0 };
  } else if (rep.design) {
    hero = { delta: rep.design.delta, best: headline?.best ?? hero?.best ?? 4, base: 1, line: `Source score, v1 → v${headline?.best ?? hero?.best ?? 4}, on the design trends`, significant: rep.design.p < 0.05, p: rep.design.p };
  }

  // Second huge figure: lead days. Unseen trends if HARNESS recorded a significant paired lead test, else the design set.
  const designBest = versions.find((v) => v.v === hero?.best);
  const designBase = versions.find((v) => v.v === (hero?.base ?? 1));
  const lead =
    scale?.leadTest?.significant && scale.best?.lead != null && scale.base?.lead != null
      ? { best: scale.best.lead, base: scale.base.lead, where: `on ${scale.trends.toLocaleString("en-US")} unseen trends` }
      : designBest?.dev.lead != null && designBase?.dev.lead != null && !scaleLeads
        ? { best: designBest.dev.lead, base: designBase.dev.lead, where: "on the same trends" }
        : null;
  const about = (x: number) => `~${Math.round(x / 10) * 10}`;

  // Huge relative figures, best vs base, each dropped when its data is missing.
  const figs: { key: string; big: string; unit?: string; label: string }[] = [];
  const pTxt = (p: number) => (p < 0.001 ? "p < 0.001" : p < 0.01 ? "p < 0.01" : `p = ${p.toFixed(2)}`);
  const u = data.unseen;
  if (u.lead && u.lead.best > u.lead.base) {
    figs.push({ key: "lead", big: `${u.lead.ratio.toFixed(1)}×`, unit: "earlier", label: `${u.lead.delta} more days ahead of the mainstream on ${u.lead.trends} trends it had never seen (${u.lead.base} → ${u.lead.best} days, ${pTxt(u.lead.p)})` });
  } else if (hero && lead && lead.base > 0 && lead.best > lead.base) {
    figs.push({ key: "lead", big: `${(lead.best / lead.base).toFixed(1)}×`, unit: "earlier", label: `first early source found ${about(lead.best)} vs ${about(lead.base)} days before mainstream, ${lead.where}` });
  }
  const rB = designBest?.dev.weightedRecall;
  const rA = designBase?.dev.weightedRecall;
  if (u.recall && u.recall.pct > 0) {
    figs.push({ key: "recall", big: `+${u.recall.pct}%`, label: `more of the right places found on ${u.recall.trends} trends it had never seen (${pTxt(u.recall.p)})` });
  } else if (hero && rB != null && rA != null && rA > 0 && rB > rA) {
    figs.push({ key: "recall", big: `+${Math.round((rB / rA - 1) * 100)}%`, label: `more of the known early pages found (${rA.toFixed(2)} → ${rB.toFixed(2)} weighted recall)` });
  }
  const iB = designBest?.dev.invented;
  const iA = designBase?.dev.invented;
  if (hero && iB != null && iA != null && iB < iA) {
    figs.push({ key: "invented", big: `${iB}`, label: `invented sources (v${hero.base}: ${iA})` });
  }

  const bars: Bar[] = scaleLeads && scale && scale.bars.length >= 2 ? scale.bars : versions.filter((v) => v.dev.n >= 2).map((v) => ({ v: v.v, mean: v.dev.mean, ci: v.dev.ci }));

  return (
    <main className="shell">
      <PageHeader
        page="Improvement"
        title={hero ? <span className={css.big}>{signed(hero.delta)} points</span> : "Does fixing the agent actually help?"}
        subtitle={
          hero ? (
            <span className={css.sub}>
              {hero.line}
              <span className={hero.significant ? css.pillYes : css.pillNo}>{hero.significant ? "significant" : "not significant"}</span>
              {data.unseen.scoreUnseen && !data.unseen.scoreUnseen.significant ? (
                <span className={css.partial}>
                  On {data.unseen.scoreUnseen.trends} unseen trends: {signed(data.unseen.scoreUnseen.delta)} points, not significant yet
                  {data.unseen.scoreUnseen.p != null ? ` (p = ${data.unseen.scoreUnseen.p.toFixed(2)})` : ""}.
                </span>
              ) : scale && !scaleLeads ? (
                <span className={css.partial}>
                  On {scale.trends.toLocaleString("en-US")} unseen trends so far: {signed(scale.delta)}, not yet significant.
                </span>
              ) : null}
            </span>
          ) : (
            "Source score of each version of our trend-sources agent."
          )
        }
      />

      {figs.length ? (
        <div className={css.figs}>
          {figs.map((g) => (
            <div key={g.key} className={css.fig}>
              <span className={css.figBig}>
                {g.big}
                {g.unit ? <span className={css.figUnit}> {g.unit}</span> : null}
              </span>
              <span className={css.figLbl}>{g.label}</span>
            </div>
          ))}
        </div>
      ) : null}

      <section className={`aura ${css.stage}`}>
        <div className={`glass ${css.panel}`}>
          <Chart bars={bars} highlight={hero?.best ?? null} base={hero?.base ?? 1} />
          <p className={css.caption}>
            Source score of each agent version, 0–100 (mean of its {scaleLeads ? "run on the unseen trends" : "live runs"}); the dashed line is v1, the whiskers a 95% confidence interval.
          </p>
        </div>
      </section>

      {beforeAfter ? <Before ba={beforeAfter} /> : null}

      <FinePrint>
        <p>
          Each version of the agent is run on the same {data.designTrends ? `${data.designTrends} ` : ""}design trends, then on trends never used to design the fixes. The source score
          (0–100) rewards early pages the agent opened or cited before the day it was asked. The chart shows the mean score per version; the thin lines are 95% confidence intervals
          {scale ? `, here over the ${scale.trends.toLocaleString("en-US")} unseen trends (one live run per version)` : ", over the repeated live runs"}.
        </p>
        <ul className={css.versions}>
          {versions.map((v) => (
            <li key={v.v}>
              <span className={css.vTag}>v{v.v}</span> {v.plain}.{" "}
              <span className={css.num}>
                {f1(v.dev.mean)}
                {v.dev.ci != null ? ` ± ${f1(v.dev.ci)}` : ""}
              </span>{" "}
              on the design set, {runs(v.dev.n)}
              {v.dev.invented != null ? `, ${plural(v.dev.invented, "invented link")}` : ""}
              {v.ho ? (
                <>
                  ; held-out set{v.ho.trends != null ? ` (${v.ho.trends} trends)` : ""}: <span className={css.num}>{f1(v.ho.mean)}</span>, {runs(v.ho.n)}
                </>
              ) : null}
              {v.v === single?.v ? " — reruns pending before it can be compared" : ""}.
            </li>
          ))}
        </ul>
        {scale ? <ScaleDetail sc={scale} /> : null}
        {headline ? <DesignLine h={headline} /> : null}
        {beforeAfter ? (
          <p>
            Before/after trend ({beforeAfter.trend}): the {beforeAfter.total} early pages are the dataset&apos;s pages captured before the question date ({beforeAfter.d}); a page counts as
            found when the agent opened or cited it. Runs: <a href={`/sources/${beforeAfter.base.runId}`}>v{beforeAfter.base.v}</a> ·{" "}
            <a href={`/sources/${beforeAfter.best.runId}`}>v{beforeAfter.best.v}</a>.
          </p>
        ) : null}
      </FinePrint>
    </main>
  );
}

/** The scale evaluation's statistics (fine print): test, p-value, per-version stats. */
function ScaleDetail({ sc }: { sc: ScaleHeadline }) {
  const stat = (v: number, x: ScaleHeadline["best"]) =>
    x ? `v${v} ${f1(x.mean)}${x.ci != null ? ` ± ${f1(x.ci)}` : ""}${x.lead != null ? `, first good source ${Math.round(x.lead)} days ahead (median)` : ""}${x.invented != null ? `, ${plural(x.invented, "invented link")}` : ""}` : null;
  return (
    <p>
      Unseen trends ({sc.trends.toLocaleString("en-US")}): v{sc.version} vs v1, one live run each, paired per trend: {sc.better} better, {sc.worse} worse, mean difference{" "}
      {signed(sc.delta)}
      {sc.deltaCi != null ? ` ± ${f1(sc.deltaCi)}` : ""} · {pStr(sc.p)}, {sc.test}
      {sc.significant ? " · significant at 5%" : " · not significant at 5%"}. {[stat(sc.version, sc.best), stat(1, sc.base)].filter(Boolean).join(" · ")}.
    </p>
  );
}

/** The design-set (or held-out) result with its test. */
function DesignLine({ h }: { h: Headline }) {
  return (
    <p>
      {h.split === "heldout" ? `Held-out set (${h.trends ?? ""} trends):` : `Design set (${h.trends ?? ""} trends):`} {signed(h.delta)} points (v{h.best} {f1(h.bestStats.mean)} vs v{h.base}{" "}
      {f1(h.baseStats.mean)}, {runs(h.bestStats.n)} each) · {pStr(h.p)}, {h.test}
      {h.p < 0.05 ? " · significant at 5%" : " · not significant at 5%"}.
    </p>
  );
}

/** A bar with rounded top corners and a flat base. */
const topRounded = (x: number, y: number, w: number, h: number, r: number) => {
  const k = Math.min(r, w / 2, h);
  return `M${x},${y + h}V${y + k}Q${x},${y} ${x + k},${y}H${x + w - k}Q${x + w},${y} ${x + w},${y + k}V${y + h}Z`;
};

/** One bar per version from 0, winner in lime, thin 95% error bars, value on each bar, dashed line at the v1 level. */
function Chart({ bars, highlight, base }: { bars: Bar[]; highlight: number | null; base: number }) {
  const W = 1000;
  const H = 400;
  const T = 44;
  const B = 44;
  const L = 24;
  const R = 24;
  const top = Math.max(10, Math.ceil(Math.max(...bars.map((b) => b.mean + (b.ci ?? 0))) / 10) * 10);
  const y = (v: number) => T + (1 - v / top) * (H - T - B);
  const slot = (W - L - R) / Math.max(1, bars.length);
  const bw = Math.min(150, slot * 0.56);
  const cx = (i: number) => L + slot * (i + 0.5);
  const ref = bars.find((b) => b.v === base) ?? null;
  return (
    <div className={css.chart}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Source score by version: ${bars.map((b) => `v${b.v} ${f1(b.mean)}${b.ci != null ? ` (95% CI ± ${f1(b.ci)})` : ""}`).join(", ")}`}>
        <line className={css.axis} x1={L} x2={W - R} y1={y(0)} y2={y(0)} />
        {bars.map((b, i) => {
          const hot = b.v === highlight;
          const x = cx(i);
          const yTop = y(b.mean);
          const labelY = (b.ci != null ? Math.min(yTop, y(b.mean + b.ci)) : yTop) - 12;
          return (
            <g key={b.v}>
              <path className={hot ? css.barHot : css.bar} d={topRounded(x - bw / 2, yTop, bw, y(0) - yTop, 10)} />
              {b.ci != null ? (
                <g className={hot ? css.errHot : css.err}>
                  <line x1={x} x2={x} y1={y(Math.max(0, b.mean - b.ci))} y2={y(b.mean + b.ci)} />
                  <line x1={x - 6} x2={x + 6} y1={y(b.mean + b.ci)} y2={y(b.mean + b.ci)} />
                  <line x1={x - 6} x2={x + 6} y1={y(Math.max(0, b.mean - b.ci))} y2={y(Math.max(0, b.mean - b.ci))} />
                </g>
              ) : null}
              <text className={hot ? css.valHot : css.val} x={x} y={labelY} textAnchor="middle">
                {f1(b.mean)}
              </text>
              <text className={hot ? css.verHot : css.ver} x={x} y={H - 14} textAnchor="middle">
                v{b.v}
              </text>
            </g>
          );
        })}
        {ref ? <line className={css.ref} x1={L} x2={W - R} y1={y(ref.mean)} y2={y(ref.mean)} /> : null}
      </svg>
    </div>
  );
}

/** One trend, before and after: a one-line caption and two small rows (v1, best version) with their found pages as dots. */
function Before({ ba }: { ba: BeforeAfter }) {
  const t = (s: string) => Date.parse(`${s}T00:00:00Z`);
  const t0 = Math.min(...ba.base.places.map((p) => t(p.date)), t(ba.d));
  const t1 = t(ba.m);
  const pos = (s: string) => `${((t(s) - t0) / Math.max(1, t1 - t0)) * 100}%`;
  const line =
    ba.base.found > 0
      ? `${f1(ba.best.found / ba.base.found).replace(/\.0$/, "")}× more early pages found on ${ba.trend}`
      : `${ba.best.found} vs 0 early pages found on ${ba.trend}`;
  const row = (side: BeforeAfter["base"], hot: boolean) => (
    <div className={css.baRow}>
      <span className={hot ? css.baVHot : css.baV}>v{side.v}</span>
      <div className={css.track} aria-hidden>
        <span className={css.asked} style={{ left: pos(ba.d) }} />
        {side.places.map((p, i) => (
          <span key={i} className={p.found ? css.dotOn : css.dotOff} style={{ left: pos(p.date) }} />
        ))}
      </div>
      <span className={css.baCount}>
        {side.found} / {ba.total}
      </span>
    </div>
  );
  return (
    <section className={css.before}>
      <p className={css.baLine}>{line}</p>
      {row(ba.base, false)}
      {row(ba.best, true)}
    </section>
  );
}
