/**
 * Home hero chart (owner: SHOW): the whole ground truth at once. One thin row per trend that went mainstream,
 * x = days before its mainstream date (−365 → 0), one small dot per dated early page; rows sorted by first signal.
 * Lime = a page a recorded agent run opened or cited before the day it was asked; grey = the rest.
 * Server component: two SVG paths (grey, lime), so thousands of dots stay cheap.
 */
export interface FieldRow {
  id: string;
  label: string;
  dots: { lead: number; found: boolean }[];
}

const W = 1000;
const L = 8;
const R = 150;
const ROW = 3.4;
const TOP = 8;
const MAX = 365;

export function GroundTruthField({ rows }: { rows: FieldRow[] }) {
  const sorted = [...rows].sort((a, b) => Math.max(...b.dots.map((d) => d.lead)) - Math.max(...a.dots.map((d) => d.lead)));
  const H = TOP + sorted.length * ROW + 34;
  const x = (lead: number) => L + (1 - Math.min(lead, MAX) / MAX) * (W - L - R);
  const dot = (cx: number, cy: number, r: number) => `M${(cx - r).toFixed(1)} ${cy.toFixed(1)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
  let grey = "";
  let lime = "";
  sorted.forEach((row, i) => {
    const cy = TOP + i * ROW + ROW / 2;
    for (const d of row.dots) {
      if (d.lead < 0) continue;
      if (d.found) lime += dot(x(d.lead), cy, 2.6);
      else grey += dot(x(d.lead), cy, 1.45);
    }
  });
  const x0 = x(0);
  const axisY = TOP + sorted.length * ROW + 6;
  const ticks = [365, 270, 180, 90];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "auto", display: "block", overflow: "visible" }} role="img" aria-label={`${sorted.length} trends, each early page placed by how many days before the trend went mainstream it appeared`}>
      <path d={grey} fill="var(--color-text-secondary)" opacity={0.5} />
      <path d={lime} fill="var(--lime-3)" stroke="var(--color-text-primary)" strokeWidth={0.7} />
      <line x1={x0} x2={x0} y1={0} y2={axisY} stroke="var(--color-text-primary)" strokeWidth={1.6} />
      <text x={x0 + 10} y={14} fontSize={13} fontWeight={600} fill="var(--color-text-primary)">
        went mainstream
      </text>
      <text x={x0 + 10} y={30} fontSize={12} fill="var(--color-text-secondary)">
        day 0, each row a trend
      </text>
      <line x1={L} x2={x0} y1={axisY} y2={axisY} stroke="var(--color-border)" strokeWidth={1} />
      {ticks.map((t) => (
        <text key={t} x={x(t)} y={axisY + 18} fontSize={12} textAnchor="middle" fill="var(--color-text-secondary)">
          {t === 365 ? "1 year before" : `${t} days`}
        </text>
      ))}
    </svg>
  );
}
