"use client";
/**
 * A small ASCII "time rewind" motif (owner: SHOW): `|<< 2026-12-03` counts back day by day to the date the hero
 * trend's first signal appeared, with a lime progress bar of block characters, then holds. Mono, ink, one lime
 * accent. Reduced motion: shows the end state.
 */
import { useEffect, useState } from "react";

const DAY = 86_400_000;
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);

export function RewindTicker({ to, from = Date.now() }: { to: string; from?: number }) {
  const end = Date.parse(`${to}T00:00:00Z`);
  const start = Math.floor(from / DAY) * DAY;
  const [t, setT] = useState(start);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setT(end);
      return;
    }
    const total = 1600;
    const t0 = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const k = Math.min(1, (now - t0) / total);
      const eased = 1 - Math.pow(1 - k, 3);
      setT(start - (start - end) * eased);
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [start, end]);

  const cells = 14;
  const done = Math.round(((start - t) / Math.max(DAY, start - end)) * cells);
  return (
    <span className="rewind" aria-label={`Rewinding the web to ${to}`}>
      <span aria-hidden>|&lt;&lt;</span> <span className="num">{iso(t)}</span>{" "}
      <span aria-hidden className="rewind-bar">
        <span className="rewind-on">{"█".repeat(Math.max(0, Math.min(cells, done)))}</span>
        {"░".repeat(Math.max(0, cells - done))}
      </span>
    </span>
  );
}
