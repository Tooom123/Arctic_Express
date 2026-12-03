"use client";
/** Text that resolves from random glyphs into its final value (owner: SHOW). Decorative; the final text is the real one. */
import { useEffect, useState } from "react";

const GLYPHS = "!<>-_\\/[]{}—=+*^?#01";

export function Scramble({ text, ms = 900, className }: { text: string; ms?: number; className?: string }) {
  const [out, setOut] = useState(text);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / ms);
      const fixed = Math.floor(p * text.length);
      let s = text.slice(0, fixed);
      for (let i = fixed; i < text.length; i++) s += text[i] === " " ? " " : GLYPHS[(Math.random() * GLYPHS.length) | 0];
      setOut(s);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [text, ms]);
  return (
    <span className={className} aria-label={text}>
      {out}
    </span>
  );
}
