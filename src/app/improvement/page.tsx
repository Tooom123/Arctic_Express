/**
 * Improvement (owner: SHOW): trend-sources source score per agent version, with 95% error bars from repeated live runs
 * and the held-out score. Reads data/demo/improvement.json (written by `npm run sources -- --phase report`). Every number
 * comes from that file; significance is stated as measured.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { listRuns } from "../sources/load";
import css from "./Improvement.module.css";

export const metadata = { title: "Improvement — HINDSIGHT" };
export const dynamic = "force-dynamic";

interface Point {
  version: string;
  label: string;
  devMean: number | null;
  devCiLow: number | null;
  devCiHigh: number | null;
  devScores: number[];
  hoMean: number | null;
  hoCiLow: number | null;
  hoCiHigh: number | null;
  hoScores: number[];
  devRunId: string | null;
  hoRunId: string | null;
  n: number;
  hoN: number;
}
interface Sig {
  compared?: string;
  deltaMean?: number;
  p?: number;
  pName: string;
  significantAt05?: boolean;
  trendsBetter?: number;
  trendsWorse?: number;
}

const num = (x: unknown): number | null => (typeof x === "number" && Number.isFinite(x) ? x : null);
const nums = (x: unknown): number[] => (Array.isArray(x) ? x.filter((v): v is number => typeof v === "number" && Number.isFinite(v)) : []);
type Obj = Record<string, unknown>;
const obj = (x: unknown): Obj => (x && typeof x === "object" ? (x as Obj) : {});

function load(): { points: Point[]; dev: Sig | null; heldout: Sig | null; generatedAt: string | null } | null {
  const file = join(process.cwd(), "data/demo/improvement.json");
  if (!existsSync(file)) return null;
  let raw: Obj;
  try {
    raw = obj(JSON.parse(readFileSync(file, "utf8")));
  } catch {
    return null;
  }
  const rows = Array.isArray(raw.rows) ? raw.rows.map(obj) : [];
  const series = Array.isArray(raw.series) ? raw.series.map(obj) : [];
  const known = new Set(listRuns().map((r) => r.runId));
  const points: Point[] = series.map((s) => {
    const vn = Number(String(s.version ?? "").replace(/^v/, ""));
    const row = rows.find((r) => r.version === vn) ?? {};
    const dev = obj(row.dev);
    const ho = obj(row.heldout);
    const devRuns = Array.isArray(dev.runs) ? dev.runs.map(obj) : [];
    const hoRuns = Array.isArray(ho.runs) ? ho.runs.map(obj) : [];
    const devRun = (devRuns.find((r) => r.lineage === "sources") ?? devRuns[0])?.runId;
    const hoRun = typeof ho.runId === "string" ? ho.runId : hoRuns[0]?.runId;
    const hoScoreOld = num(s.heldoutScore);
    return {
      version: String(s.version ?? `v${vn}`),
      label: String(s.label ?? row.change ?? ""),
      devMean: num(s.devMean),
      devCiLow: num(s.devCiLow),
      devCiHigh: num(s.devCiHigh),
      devScores: nums(s.devScores),
      hoMean: num(s.heldoutMean) ?? hoScoreOld,
      hoCiLow: num(s.heldoutCiLow),
      hoCiHigh: num(s.heldoutCiHigh),
      hoScores: nums(s.heldoutScores),
      devRunId: typeof devRun === "string" && known.has(devRun) ? devRun : null,
      hoRunId: typeof hoRun === "string" && known.has(hoRun) ? hoRun : null,
      n: num(dev.n) ?? nums(s.devScores).length,
      hoN: num(ho.n) ?? (hoScoreOld != null ? 1 : nums(s.heldoutScores).length),
    };
  });
  const sig = obj(raw.significance);
  const d = obj(sig.dev);
  const h = obj(sig.heldout);
  const toSig = (o: Obj, pKey: string, pName: string): Sig | null =>
    Object.keys(o).length
      ? { compared: typeof o.compared === "string" ? o.compared : undefined, deltaMean: num(o.deltaMean) ?? undefined, p: num(o[pKey]) ?? undefined, pName, significantAt05: typeof o.significantAt05 === "boolean" ? o.significantAt05 : undefined, trendsBetter: num(o.trendsBetter) ?? undefined, trendsWorse: num(o.trendsWorse) ?? undefined }
      : null;
  return {
    points,
    dev: toSig(d, "pExactPermutation", "exact permutation test"),
    heldout: toSig(h, "pPairedSignFlip", "paired sign-flip test"),
    generatedAt: typeof raw.generatedAt === "string" ? raw.generatedAt : null,
  };
}

const signed = (x: number) => `${x > 0 ? "+" : x < 0 ? "−" : "±"}${Math.abs(x).toFixed(1)} pts`;
const pStr = (p: number) => (p < 0.01 ? "p < 0.01" : `p = ${p.toFixed(2)}`);

function sigSentence(s: Sig, where: string): string {
  const parts = [`${s.compared ?? where}: ${s.deltaMean != null ? signed(s.deltaMean) : "no difference measured"}`];
  if (s.trendsBetter != null && s.trendsWorse != null) parts.push(`better on ${s.trendsBetter} trends, worse on ${s.trendsWorse}`);
  if (s.p != null) parts.push(`${pStr(s.p)} (${s.pName})`);
  const verdict = s.significantAt05 == null ? "" : s.significantAt05 ? " Significant at 5%." : " Not significant at 5%.";
  return `${parts.join(", ")}.${verdict}`;
}

export default function ImprovementPage() {
  const data = load();
  if (!data || !data.points.length) {
    return (
      <main className="shell">
        <EmptyState title="The improvement runs are in progress" description="Each agent version is run several times on the design trends, then once on held-out trends. The chart appears as soon as the first report is recorded." headingLevel={1} />
      </main>
    );
  }
  return (
    <main className="shell">
      <header className={css.head}>
        <Text type="supporting" color="secondary">
          Trend sources · improvement loop
        </Text>
        <Heading level={1}>Source score per version</Heading>
        <Text color="secondary">
          Each dot is the mean of repeated live runs on the design trends, with its 95% confidence interval; faint dots are the single runs. The lime diamond is the score on held-out trends, never used to design a change.
        </Text>
      </header>
      <section className={`aura ${css.stage}`}>
        <div className={`glass ${css.panel}`}>
          <Chart points={data.points} />
        </div>
      </section>
      <div className={css.sig}>
        {data.heldout ? <Text weight="semibold">{sigSentence(data.heldout, "Held-out trends")}</Text> : null}
        {data.dev ? <Text>{sigSentence(data.dev, "Design trends")}</Text> : null}
        {!data.dev && !data.heldout ? (
          <Text color="secondary">{data.points.length < 2 ? `Only ${data.points[0]!.version} is recorded so far: no comparison yet.` : "No significance test in the report yet."}</Text>
        ) : null}
      </div>
    </main>
  );
}

function Chart({ points }: { points: Point[] }) {
  const W = 1000;
  const H = 440;
  const L = 56;
  const R = 16;
  const T = 20;
  const B = 112;
  const vals = points.flatMap((p) => [p.devMean, p.devCiLow, p.devCiHigh, p.hoMean, p.hoCiLow, p.hoCiHigh, ...p.devScores, ...p.hoScores]).filter((v): v is number => v != null);
  const lo = Math.max(0, Math.floor((Math.min(...vals) - 4) / 5) * 5);
  const hi = Math.min(100, Math.ceil((Math.max(...vals) + 4) / 5) * 5);
  const span = Math.max(5, hi - lo);
  const step = span > 40 ? 10 : 5;
  const y = (v: number) => T + (1 - (v - lo) / span) * (H - T - B);
  const slot = (W - L - R) / points.length;
  const cx = (i: number) => L + slot * (i + 0.5);
  const ticks: number[] = [];
  for (let v = lo; v <= hi + 1e-9; v += step) ticks.push(v);
  const wrap = (s: string, max = Math.max(14, Math.floor(slot / 7.2))) => {
    const lines: string[] = [];
    for (const w of s.split(/\s+/)) {
      const cur = lines.at(-1);
      if (cur != null && (cur + " " + w).length <= max) lines[lines.length - 1] = `${cur} ${w}`;
      else lines.push(w);
    }
    return lines.slice(0, 3);
  };
  const jitter = (k: number, n: number) => (n <= 1 ? 0 : (k / (n - 1) - 0.5) * 16);
  return (
    <div className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={points.map((p) => `${p.version}: design mean ${p.devMean ?? "n/a"}${p.devCiLow != null ? ` (95% CI ${p.devCiLow} to ${p.devCiHigh})` : ""}${p.hoMean != null ? `, held-out ${p.hoMean}` : ""}`).join("; ")}>
        {ticks.map((v) => (
          <g key={v}>
            <line className="grid-line" x1={L} x2={W - R} y1={y(v)} y2={y(v)} />
            <text className={css.tick} x={L - 10} y={y(v) + 4} textAnchor="end">
              {v}
            </text>
          </g>
        ))}
        {points.map((p, i) => {
          const xd = cx(i) - (p.hoMean != null ? 18 : 0);
          const xh = cx(i) + 18;
          return (
            <g key={p.version}>
              {p.devScores.map((v, k) => (
                <circle key={k} className={css.run} cx={xd + jitter(k, p.devScores.length) - 22} cy={y(v)} r={4} />
              ))}
              {p.devCiLow != null && p.devCiHigh != null ? (
                <g className={css.bar}>
                  <line x1={xd} x2={xd} y1={y(p.devCiLow)} y2={y(p.devCiHigh)} />
                  <line x1={xd - 8} x2={xd + 8} y1={y(p.devCiLow)} y2={y(p.devCiLow)} />
                  <line x1={xd - 8} x2={xd + 8} y1={y(p.devCiHigh)} y2={y(p.devCiHigh)} />
                </g>
              ) : null}
              {p.devMean != null ? (
                <>
                  <circle className={css.mean} cx={xd} cy={y(p.devMean)} r={7} />
                  <text className={css.val} x={xd + 14} y={y(p.devMean) + 5}>
                    {p.devMean.toFixed(1)}
                  </text>
                </>
              ) : null}
              {p.hoMean != null ? (
                <>
                  {p.hoScores.length > 1 ? p.hoScores.map((v, k) => <circle key={`h${k}`} className={css.run} cx={xh + 22 + jitter(k, p.hoScores.length)} cy={y(v)} r={4} />) : null}
                  {p.hoCiLow != null && p.hoCiHigh != null ? (
                    <g className={css.bar}>
                      <line x1={xh} x2={xh} y1={y(p.hoCiLow)} y2={y(p.hoCiHigh)} />
                      <line x1={xh - 8} x2={xh + 8} y1={y(p.hoCiLow)} y2={y(p.hoCiLow)} />
                      <line x1={xh - 8} x2={xh + 8} y1={y(p.hoCiHigh)} y2={y(p.hoCiHigh)} />
                    </g>
                  ) : null}
                  <rect className={css.ho} x={xh - 7} y={y(p.hoMean) - 7} width={14} height={14} transform={`rotate(45 ${xh} ${y(p.hoMean)})`} />
                  <text className={css.val} x={xh + (p.hoScores.length > 1 ? 40 : 14)} y={y(p.hoMean) + 5}>
                    {p.hoMean.toFixed(1)}
                  </text>
                </>
              ) : null}
              <text className={css.version} x={cx(i)} y={H - B + 30} textAnchor="middle">
                {p.version}
              </text>
              <text className={css.change} x={cx(i)} y={H - B + 50} textAnchor="middle">
                {wrap(p.label).map((line, k) => (
                  <tspan key={k} x={cx(i)} dy={k ? 16 : 0}>
                    {line}
                  </tspan>
                ))}
              </text>
              <text className={css.meta} x={cx(i)} y={H - 8} textAnchor="middle">
                {`${p.n} design run${p.n === 1 ? "" : "s"}${p.hoN ? ` · ${p.hoN} held-out` : ""}`}
              </text>
            </g>
          );
        })}
      </svg>
      <div className={css.links}>
        {points.map((p) => (
          <span key={p.version} className={css.linkCell}>
            {p.devRunId ? <a href={`/sources/${p.devRunId}`}>Design run</a> : null}
            {p.hoRunId ? <a href={`/sources/${p.hoRunId}`}>Held-out run</a> : null}
          </span>
        ))}
      </div>
    </div>
  );
}
