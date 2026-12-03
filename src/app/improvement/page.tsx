/**
 * Improvement (owner: SHOW): does fixing the agent actually help? One headline computed from the recorded runs (best
 * version with ≥ 2 runs vs v1, with its test), the source score per version with 95% error bars and held-out diamonds,
 * and one trend before/after. Every number comes from data/demo/improvement.json and the run files (see ./data.ts).
 */
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { loadTrendSources } from "@/bench/trend-sources-data";
import { loadImprovement, type BeforeAfter, type Headline, type ScaleHeadline, type Version } from "./data";
import css from "./Improvement.module.css";

export const metadata = { title: "Improvement — HINDSIGHT" };
export const dynamic = "force-dynamic";

const f1 = (x: number) => x.toFixed(1);
const signed = (x: number) => `${x > 0 ? "+" : x < 0 ? "−" : "±"}${Math.abs(x).toFixed(1)}`;
const pStr = (p: number) => (p < 0.001 ? "p < 0.001" : `p = ${p < 0.1 ? p.toFixed(3) : p.toFixed(2)}`);
const ciStr = (s: { mean: number; ci: number | null }) => (s.ci != null ? `95% CI ${f1(s.mean - s.ci)}–${f1(s.mean + s.ci)}` : "no CI yet");
const runs = (n: number) => `${n} run${n === 1 ? "" : "s"}`;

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
  // trends the scale evaluation covers: every trend of the dataset not used to design the fixes (read from the loader)
  const pending = (() => {
    try {
      const total = loadTrendSources().trends.length;
      return data.designTrends ? total - data.designTrends : null;
    } catch {
      return null;
    }
  })();
  const hoTrends = versions.find((v) => v.ho?.trends != null)?.ho?.trends ?? null;
  return (
    <main className="shell">
      <header className={css.head}>
        <Text type="supporting" color="secondary">
          Improvement loop · trend sources
        </Text>
        {scale ? (
          <>
            <ScaleHero sc={scale} />
            {headline ? <DesignLine h={headline} /> : null}
          </>
        ) : headline ? (
          <>
            <h1 className={css.hero}>
              Evaluation on every trend never used to design the fixes: <span className={css.heroNum}>in progress</span>
            </h1>
            {pending ? (
              <p className={css.heroSub}>
                Up to {pending.toLocaleString("en-US")} trends of the dataset, v1 vs v{headline.best}, paired per trend. The headline switches to it when it lands.
              </p>
            ) : null}
            <DesignLine h={headline} />
          </>
        ) : (
          <Heading level={1}>Source score per agent version</Heading>
        )}
        {single ? (
          <Text color="secondary">
            <span className={css.num}>
              v{single.v}: {f1(single.dev.mean)}, 1 run so far
            </span>{" "}
            — reruns pending before it can be compared.
          </Text>
        ) : null}
      </header>

      <section className={`aura ${css.stage}`}>
        <div className={`glass ${css.panel}`}>
          <div className={css.legend}>
            <span>
              <i className={css.kMean} /> mean of the live runs
            </span>
            <span>
              <i className={css.kBar} /> 95% confidence interval
            </span>
            <span>
              <i className={css.kRun} /> single run
            </span>
            {hoTrends != null ? (
              <span>
                <i className={css.kHo} /> judged on {hoTrends} trends never used to design the fixes
              </span>
            ) : null}
            <span className={css.legendNote}>Source score, 0–100{data.designTrends ? `, same ${data.designTrends} trends for every version` : ""}</span>
          </div>
          <Chart versions={versions} highlight={headline?.best ?? null} />
        </div>
      </section>

      {beforeAfter ? <Before ba={beforeAfter} /> : null}
    </main>
  );
}

/** Headline from the scale evaluation: every trend never used to design the fixes, paired per trend vs v1. */
function ScaleHero({ sc }: { sc: ScaleHeadline }) {
  const up = sc.delta > 0;
  const stat = (v: number, x: ScaleHeadline["best"]) =>
    x ? `v${v} ${f1(x.mean)}${x.ci != null ? ` ± ${f1(x.ci)}` : ""}${x.lead != null ? `, first good source ${Math.round(x.lead)} days ahead (median)` : ""}${x.invented != null ? `, ${x.invented} invented links` : ""}` : null;
  return (
    <>
      <h1 className={css.hero}>
        <span className={css.heroNum}>{signed(sc.delta)} points</span> on {sc.trends.toLocaleString("en-US")} trends never used to design the fixes
      </h1>
      <p className={css.heroSub}>
        v{sc.version} vs v1, one live run each, paired per trend: {sc.better} better, {sc.worse} worse · {pStr(sc.p)}, paired sign-flip test ·{" "}
        <span className={sc.significant && up ? css.sigYes : css.sigNo}>
          {!up ? "no improvement" : sc.significant ? "significant at 5%" : "not significant at 5%"}
        </span>
      </p>
      <p className={css.heroSub}>
        {[stat(sc.version, sc.best), stat(1, sc.base)].filter(Boolean).join(" · ")}
      </p>
    </>
  );
}

/** The 14-design-trend result, as the secondary line under the scale headline. */
function DesignLine({ h }: { h: Headline }) {
  return (
    <p className={css.heroSub}>
      {h.split === "heldout" ? `Held-out set (${h.trends ?? ""} trends):` : `Design set (${h.trends ?? ""} trends):`} {signed(h.delta)} points (v{h.best} {f1(h.bestStats.mean)} vs v{h.base} {f1(h.baseStats.mean)}, {runs(h.bestStats.n)} each) · {pStr(h.p)},{" "}
      {h.test}
      {h.p < 0.05 ? " · significant at 5%" : " · not significant at 5%"}
    </p>
  );
}

function Hero({ h }: { h: Headline }) {
  const where = h.split === "heldout" ? `on ${h.trends ?? "the"} trends never used to design the fixes` : `on the same ${h.trends ?? ""} trends`.replace("  ", " ");
  const sig = h.p < 0.05;
  return (
    <>
      <h1 className={css.hero}>
        <span className={css.heroNum}>{signed(h.delta)} points</span> {where}
      </h1>
      <p className={css.heroSub}>
        <b>
          v{h.best} {f1(h.bestStats.mean)}
        </b>{" "}
        ({ciStr(h.bestStats)}, {runs(h.bestStats.n)}) vs{" "}
        <b>
          v{h.base} {f1(h.baseStats.mean)}
        </b>{" "}
        ({ciStr(h.baseStats)}, {runs(h.baseStats.n)}) · {pStr(h.p)}, {h.test} ·{" "}
        <span className={sig ? css.sigYes : css.sigNo}>{sig ? "significant at 5%" : "not significant at 5%"}</span>
      </p>
    </>
  );
}

function Chart({ versions, highlight }: { versions: Version[]; highlight: number | null }) {
  const W = 1000;
  const H = 420;
  const L = 48;
  const R = 16;
  const T = 24;
  const B = 92;
  const vals = versions.flatMap((v) => [v.dev.mean, ...v.dev.runs.map((r) => r.score), ...(v.dev.ci != null ? [v.dev.mean - v.dev.ci, v.dev.mean + v.dev.ci] : []), ...(v.ho ? [v.ho.mean, ...v.ho.runs.map((r) => r.score), ...(v.ho.ci != null ? [v.ho.mean - v.ho.ci, v.ho.mean + v.ho.ci] : [])] : [])]);
  const lo = Math.max(0, Math.floor((Math.min(...vals) - 4) / 5) * 5);
  const hi = Math.min(100, Math.ceil((Math.max(...vals) + 4) / 5) * 5);
  const span = Math.max(5, hi - lo);
  const step = span > 40 ? 10 : 5;
  const y = (v: number) => T + (1 - (v - lo) / span) * (H - T - B);
  const slot = (W - L - R) / versions.length;
  const cx = (i: number) => L + slot * (i + 0.5);
  const ticks: number[] = [];
  for (let v = lo; v <= hi + 1e-9; v += step) ticks.push(v);
  const wrap = (s: string, max = Math.max(14, Math.floor(slot / 7.6))) => {
    const lines: string[] = [];
    for (const w of s.split(/\s+/)) {
      const cur = lines.at(-1);
      if (cur != null && (cur + " " + w).length <= max) lines[lines.length - 1] = `${cur} ${w}`;
      else lines.push(w);
    }
    return lines.slice(0, 3);
  };
  const jitter = (k: number, n: number) => (n <= 1 ? 0 : (k / (n - 1) - 0.5) * 14);
  const errBar = (x: number, m: number, c: number) => (
    <g className={css.bar}>
      <line x1={x} x2={x} y1={y(m - c)} y2={y(m + c)} />
      <line x1={x - 7} x2={x + 7} y1={y(m - c)} y2={y(m - c)} />
      <line x1={x - 7} x2={x + 7} y1={y(m + c)} y2={y(m + c)} />
    </g>
  );
  return (
    <div className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={versions.map((v) => `v${v.v}: mean ${f1(v.dev.mean)} over ${runs(v.dev.n)}${v.dev.ci != null ? ` (${ciStr(v.dev)})` : ""}${v.ho ? `, held-out ${f1(v.ho.mean)}` : ""}`).join("; ")}>
        {ticks.map((v) => (
          <g key={v}>
            <line className="grid-line" x1={L} x2={W - R} y1={y(v)} y2={y(v)} />
            <text className={css.tick} x={L - 10} y={y(v) + 4} textAnchor="end">
              {v}
            </text>
          </g>
        ))}
        {versions.map((v, i) => {
          const hot = v.v === highlight;
          const xd = cx(i) - (v.ho ? 20 : 0);
          const xh = cx(i) + 26;
          return (
            <g key={v.v}>
              {hot ? <rect className={css.hotCol} x={cx(i) - slot / 2 + 6} y={T - 14} width={slot - 12} height={H - T - B + 28} rx={14} /> : null}
              {v.dev.runs.map((r, k) => (
                <circle key={r.runId} className={css.run} cx={xd - 20 + jitter(k, v.dev.runs.length)} cy={y(r.score)} r={4} />
              ))}
              {v.dev.ci != null ? errBar(xd, v.dev.mean, v.dev.ci) : null}
              <circle className={hot ? css.meanHot : css.mean} cx={xd} cy={y(v.dev.mean)} r={hot ? 9 : 7} />
              <text className={hot ? css.valHot : css.val} x={xd + 14} y={y(v.dev.mean) + 5}>
                {f1(v.dev.mean)}
              </text>
              {v.ho ? (
                <>
                  {v.ho.ci != null ? errBar(xh, v.ho.mean, v.ho.ci) : null}
                  <rect className={css.ho} x={xh - 7} y={y(v.ho.mean) - 7} width={14} height={14} transform={`rotate(45 ${xh} ${y(v.ho.mean)})`} />
                  <text className={css.val} x={xh + 13} y={y(v.ho.mean) + 5}>
                    {f1(v.ho.mean)}
                  </text>
                </>
              ) : null}
              <text className={hot ? css.versionHot : css.version} x={cx(i)} y={H - B + 30} textAnchor="middle">
                v{v.v}
              </text>
              <text className={css.change} x={cx(i)} y={H - B + 50} textAnchor="middle">
                {wrap(v.plain).map((line, k) => (
                  <tspan key={k} x={cx(i)} dy={k ? 16 : 0}>
                    {line}
                  </tspan>
                ))}
              </text>
              <text className={css.meta} x={cx(i)} y={H - 4} textAnchor="middle">
                {`${runs(v.dev.n)}${v.ho ? ` · ${runs(v.ho.n)} held-out` : ""}${v.dev.invented != null ? ` · ${v.dev.invented} invented link${v.dev.invented === 1 ? "" : "s"}` : ""}`}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function Before({ ba }: { ba: BeforeAfter }) {
  const W = 1000;
  const L = 110;
  const R = 70;
  const row = 64;
  const T = 34;
  const H = T + row * 2 + 34;
  const t = (s: string) => Date.parse(`${s}T00:00:00Z`);
  const dates = [...ba.base.places.map((p) => p.date), ba.d, ba.m];
  const t0 = Math.min(...dates.map(t));
  const t1 = t(ba.m);
  const x = (s: string) => L + ((t(s) - t0) / Math.max(1, t1 - t0)) * (W - L - R);
  const fmt = (s: string) => new Date(t(s)).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  const lane = (places: BeforeAfter["base"]["places"], cy: number) => {
    // simple stacking: dots closer than 11 px move up/down a step
    const out: { px: number; py: number; found: boolean; url: string }[] = [];
    const sorted = [...places].sort((a, b) => Number(a.found) - Number(b.found) || a.date.localeCompare(b.date));
    for (const p of sorted) {
      const px = x(p.date);
      let k = 0;
      while (out.some((o) => Math.abs(o.px - px) < 11 && o.py === cy + [0, -11, 11, -22, 22][k]!) && k < 4) k++;
      out.push({ px, py: cy + [0, -11, 11, -22, 22][k]!, found: p.found, url: p.url });
    }
    return out.map((o, i) => (
      <circle key={i} className={o.found ? css.found : css.missed} cx={o.px} cy={o.py} r={o.found ? 6 : 4.5}>
        <title>{`${o.url} — ${o.found ? "found" : "missed"}`}</title>
      </circle>
    ));
  };
  const rows = [ba.base, ba.best];
  return (
    <section className={css.before}>
      <Heading level={2}>One trend, before and after</Heading>
      <p className={css.baLine}>
        <b>{ba.trend}</b> — v{ba.base.v} found <span className={css.num}>{ba.base.found}</span> of {ba.total} early places, v{ba.best.v} found{" "}
        <span className={css.num}>{ba.best.found}</span>.
      </p>
      <div className={css.baPanel}>
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${ba.trend}: v${ba.base.v} found ${ba.base.found} of ${ba.total} early places, v${ba.best.v} found ${ba.best.found}`}>
          <line className={css.dLine} x1={x(ba.d)} x2={x(ba.d)} y1={T - 12} y2={T + row * 2} />
          <text className={css.axisLbl} x={x(ba.d) - 6} y={T - 18} textAnchor="end">
            asked {fmt(ba.d)}
          </text>
          <line className={css.mLine} x1={x(ba.m)} x2={x(ba.m)} y1={T - 12} y2={T + row * 2} />
          <text className={css.axisLbl} x={x(ba.m) + 6} y={T - 18} textAnchor="start">
            mainstream
          </text>
          {rows.map((r, i) => {
            const cy = T + row * i + row / 2;
            return (
              <g key={r.v}>
                <line className="grid-line" x1={L} x2={x(ba.m)} y1={cy} y2={cy} />
                <text className={css.laneLbl} x={L - 16} y={cy + 6} textAnchor="end">
                  v{r.v}
                </text>
                <text className={css.laneCount} x={W - R + 16} y={cy + 6}>
                  {r.found}/{ba.total}
                </text>
                {lane(r.places, cy)}
              </g>
            );
          })}
          <text className={css.axisLbl} x={L} y={H - 6}>
            {fmt(ba.base.places.map((p) => p.date).sort()[0] ?? ba.d)}
          </text>
          <text className={css.axisLbl} x={x(ba.m)} y={H - 6} textAnchor="end">
            {fmt(ba.m)}
          </text>
        </svg>
        <div className={css.baKey}>
          <span>
            <i className={css.kFound} /> early place the agent opened or cited
          </span>
          <span>
            <i className={css.kMissed} /> missed
          </span>
          <span>Each dot is a page that existed before the question was asked, placed at its capture date.</span>
          <span className={css.baLinks}>
            <a href={`/sources/${ba.base.runId}`}>v{ba.base.v} run</a>
            <a href={`/sources/${ba.best.runId}`}>v{ba.best.v} run</a>
          </span>
        </div>
      </div>
    </section>
  );
}
