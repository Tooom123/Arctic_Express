"use client";
/**
 * Home background (owner: SHOW): vgpu's "Particles ocean" (fft-ocean example, MIT, github.com/vercel-labs/vgpu),
 * a WebGPU FFT ocean drawn as glowing particles. The example's renderer is used unchanged (./ocean/renderer.ts,
 * including its resource cleanup via dispose()); its WGSL was pre-bundled once with @vgpu/wgsl's loader so no build
 * plugin is needed. Adapted here: fixed full-page layer behind the content, inverted to ink on the light theme,
 * loaded lazily on the client. Falls back to the WebGL wave field (ShaderBackground) without WebGPU, on any
 * renderer error, or under prefers-reduced-motion.
 */
import { useEffect, useRef, useState } from "react";
import { ShaderBackground } from "./ShaderBackground";

export function OceanBackground() {
  const ref = useRef<HTMLCanvasElement>(null);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    if (!("gpu" in navigator) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setFallback(true);
      return;
    }
    let disposed = false;
    let dispose: (() => void) | undefined;
    void import("./ocean/renderer")
      .then(({ createRenderer }) => {
        if (disposed) return;
        const r = createRenderer({ canvas });
        dispose = r.dispose;
        return r.ready.then(() => {
          if (!disposed) canvas.dataset.ready = "1";
        });
      })
      .catch(() => {
        if (!disposed) setFallback(true);
      });
    return () => {
      disposed = true;
      dispose?.();
    };
  }, []);

  if (fallback) return <ShaderBackground />;
  return (
    <div className="ocean-bg" aria-hidden>
      <canvas ref={ref} />
    </div>
  );
}
