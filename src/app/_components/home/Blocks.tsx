/** Home building blocks (owner: SHOW): the one-line section head and the hand-made pixel icons (ink + one lime accent). */
import h from "../../home.module.css";

/** One short title, at most one line under it. `tone="dark"` for the dark band. */
export function SectionHead({ title, line }: { title: string; line?: string }) {
  return (
    <div className={h.head}>
      <h2 className={h.title}>{title}</h2>
      {line && <p className={h.line}>{line}</p>}
    </div>
  );
}

/** Pixel grids: "x" = ink (currentColor), "o" = lime accent, anything else = empty. */
const ICONS = {
  calendar: [
    "..x.....x..",
    "xxxxxxxxxxx",
    "x.........x",
    "xxxxxxxxxxx",
    "x.........x",
    "x.o.x.x.o.x",
    "x.........x",
    "x.x.o.x.x.x",
    "x.........x",
    "xxxxxxxxxxx",
  ],
  rewind: [
    "xx.....o.....o",
    "xx....oo....oo",
    "xx...ooo...ooo",
    "xx..oooo..oooo",
    "xx.ooooo.ooooo",
    "xx..oooo..oooo",
    "xx...ooo...ooo",
    "xx....oo....oo",
    "xx.....o.....o",
  ],
  score: [
    "..........oo",
    "..........oo",
    ".......xx.oo",
    ".......xx.oo",
    "....xx.xx.oo",
    "....xx.xx.oo",
    ".xx.xx.xx.oo",
    ".xx.xx.xx.oo",
    "xxxxxxxxxxxx",
  ],
  funds: [
    "x.......oooo",
    "x.........oo",
    "x........o.o",
    "x.......o...",
    "x......o....",
    "x.x...o.....",
    "x..x.o......",
    "x...x.......",
    "x...........",
    "xxxxxxxxxxxx",
  ],
  scout: [
    "..xxxxx....",
    ".x.....x...",
    "x..oo...x..",
    "x.o.....x..",
    "x.......x..",
    "x.......x..",
    ".x.....x...",
    "..xxxxxxx..",
    ".......xxx.",
    "........xxx",
    ".........xx",
  ],
  wave: [
    ".ooo......ooo",
    "o...o....o...",
    ".....oooo....",
    ".............",
    ".xxx......xxx",
    "x...x....x...",
    ".....xxxx....",
    ".............",
    ".xxx......xxx",
    "x...x....x...",
    ".....xxxx....",
  ],
  agent: [
    "...x.......x...",
    "..x.........x..",
    ".x...........x.",
    "x....ooooo....x",
    ".x...........x.",
    "..x.........x..",
    "...x.......x...",
  ],
  lab: [
    "...xxxxx...",
    "....x.x....",
    "....x.x....",
    "....x.x....",
    "...x...x...",
    "..x.....x..",
    ".x.......x.",
    "x.ooooooo.x",
    "xooooooooox",
    "xxxxxxxxxxx",
  ],
} as const;

export type IconName = keyof typeof ICONS;

export function PixelIcon({ name, px = 4 }: { name: IconName; px?: number }) {
  const rows = ICONS[name];
  const w = Math.max(...rows.map((r) => r.length));
  return (
    <svg className={h.icon} width={w * px} height={rows.length * px} viewBox={`0 0 ${w} ${rows.length}`} shapeRendering="crispEdges" aria-hidden>
      {rows.flatMap((r, y) =>
        [...r].map((c, x) =>
          c === "x" || c === "o" ? <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={c === "x" ? "currentColor" : "var(--icon-accent)"} /> : null,
        ),
      )}
    </svg>
  );
}
