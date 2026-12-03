"use client";
/**
 * Decorative ASCII field for the hero (owner: SHOW). Two interfering ripples drift apart over time —
 * the "web as it was" vs "the web now". Pure text in a <pre>; no data, no numbers. Static under reduced motion.
 */
import { useEffect, useRef } from "react";

const RAMP = " .·:-=+*#%@";

function frame(cols: number, rows: number, t: number): string {
  const ax = cols * (0.38 + 0.08 * Math.sin(t * 0.31));
  const ay = rows * 0.5;
  const bx = cols * (0.62 + 0.08 * Math.cos(t * 0.27));
  const by = rows * (0.5 + 0.12 * Math.sin(t * 0.4));
  let out = "";
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const dx1 = (x - ax) * 0.5, dy1 = y - ay; // chars are ~2x taller than wide
      const dx2 = (x - bx) * 0.5, dy2 = y - by;
      const d1 = Math.sqrt(dx1 * dx1 + dy1 * dy1);
      const d2 = Math.sqrt(dx2 * dx2 + dy2 * dy2);
      const v = Math.sin(d1 * 0.9 - t * 2.2) + Math.sin(d2 * 0.9 - t * 1.6);
      const fall = Math.max(0, 1 - Math.min(d1, d2) / (rows * 0.95));
      const n = ((v + 2) / 4) * fall;
      out += RAMP[Math.min(RAMP.length - 1, Math.floor(n * RAMP.length))];
    }
    out += "\n";
  }
  return out;
}

export function AsciiField({ cols = 72, rows = 24 }: { cols?: number; rows?: number }) {
  const ref = useRef<HTMLPreElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (still) {
      el.textContent = frame(cols, rows, 4);
      return;
    }
    let raf = 0;
    let last = 0;
    const t0 = performance.now();
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (now - last < 50) return; // ~20 fps is plenty for text
      last = now;
      el.textContent = frame(cols, rows, (now - t0) / 1000);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [cols, rows]);
  return <pre ref={ref} className="ascii" aria-hidden>{frame(cols, rows, 4)}</pre>;
}
