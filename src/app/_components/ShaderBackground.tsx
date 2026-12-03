"use client";
/**
 * Home background (owner: SHOW): a slow wave field drawn as contour lines, like a topographic map of a swell, in ink
 * at low contrast with a faint lime glow on the crests. Plain WebGL 1, one full-screen triangle pair, no library.
 * Rendered at reduced resolution and capped at ~30 fps; paused while the tab is hidden; one still frame under
 * prefers-reduced-motion; renders nothing when WebGL is unavailable (the page background shows instead).
 */
import { useEffect, useRef } from "react";
import { useMode } from "../providers";

const VERT = `attribute vec2 p;
void main() { gl_Position = vec4(p, 0.0, 1.0); }`;

const FRAG = `#extension GL_OES_standard_derivatives : enable
precision mediump float;
uniform vec2 r;
uniform float t;
uniform vec3 ink;
uniform float lineA;
uniform float limeA;
uniform float zoom;
uniform vec2 seed;
uniform float fade;

float wave(vec2 p, vec2 d, float f, float s, float ph) { return sin(dot(p, normalize(d)) * f + t * s + ph); }

// a sum of directional swells, the cheap cousin of a spectral ocean
float height(vec2 p) {
  float v = 0.0;
  v += 0.50 * wave(p, vec2(1.0, 0.3), 1.3, 0.35, 0.0);
  v += 0.35 * wave(p, vec2(-0.4, 1.0), 2.1, 0.50, 1.7);
  v += 0.25 * wave(p, vec2(0.8, -0.6), 3.4, 0.70, 4.1);
  v += 0.15 * wave(p, vec2(-1.0, -0.2), 5.3, 0.90, 2.3);
  v += 0.08 * wave(p, vec2(0.2, 1.0), 8.7, 1.30, 0.9);
  return v;
}

float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

void main() {
  vec2 uv = gl_FragCoord.xy / r.y;
  vec2 p = uv * zoom + seed;
  p += 0.25 * vec2(sin(p.y * 1.3 + t * 0.20), cos(p.x * 1.1 - t * 0.17));
  float v = height(p);

  float c = v * 6.0;
  float d = abs(fract(c + 0.5) - 0.5);
  float w = fwidth(c) * 1.1;
  float line = 1.0 - smoothstep(0.0, w, d);

  float crest = smoothstep(0.55, 1.15, v);
  float grain = hash(gl_FragCoord.xy + fract(t) * 91.0) * 0.5;

  float y = gl_FragCoord.y / r.y; // 0 at the bottom
  float la = line * lineA * (0.75 + grain) * mix(1.0, 0.3, fade * smoothstep(0.25, 0.95, y));
  float lg = crest * limeA;
  vec3 lime = vec3(0.659, 0.910, 0.290);
  float a = la + lg * (1.0 - la);
  vec3 col = ink * la + lime * lg * (1.0 - la);
  gl_FragColor = vec4(col, a);
}`;

const SCALE = 0.6;
const FRAME_MS = 1000 / 30;

/**
 * `page` (default): fixed behind the whole page. `tile`: fills its positioned parent (put it first in a card with
 * `position: relative; overflow: hidden`), denser and a little stronger so a white card gets texture. `seed` shifts
 * the field so neighbouring tiles don't look identical.
 */
export function ShaderBackground({ variant = "page", seed = 0 }: { variant?: "page" | "tile"; seed?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { mode } = useMode();
  const modeRef = useRef(mode);
  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: "low-power" });
    if (!gl || !gl.getExtension("OES_standard_derivatives")) return;

    const compile = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
    };
    const vs = compile(gl.VERTEX_SHADER, VERT);
    const fs = compile(gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) return;
    const prog = gl.createProgram()!;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    const u = {
      r: gl.getUniformLocation(prog, "r"),
      t: gl.getUniformLocation(prog, "t"),
      ink: gl.getUniformLocation(prog, "ink"),
      lineA: gl.getUniformLocation(prog, "lineA"),
      limeA: gl.getUniformLocation(prog, "limeA"),
      zoom: gl.getUniformLocation(prog, "zoom"),
      seed: gl.getUniformLocation(prog, "seed"),
      fade: gl.getUniformLocation(prog, "fade"),
    };
    const tile = variant === "tile";

    const resize = () => {
      const k = Math.min(1, window.devicePixelRatio || 1) * SCALE;
      const box = tile ? canvas.getBoundingClientRect() : { width: window.innerWidth, height: window.innerHeight };
      canvas.width = Math.max(1, Math.round(box.width * k));
      canvas.height = Math.max(1, Math.round(box.height * k));
      gl.viewport(0, 0, canvas.width, canvas.height);
    };

    const draw = (seconds: number) => {
      const dark = modeRef.current === "dark";
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(u.r, canvas.width, canvas.height);
      gl.uniform1f(u.t, tile ? 12 + (seconds - 12) * 0.25 : seconds); // tiles drift 4× slower: text sits on them
      gl.uniform3f(u.ink, dark ? 1 : 0.06, dark ? 1 : 0.06, dark ? 1 : 0.06);
      gl.uniform1f(u.lineA, tile ? (dark ? 0.08 : 0.075) : dark ? 0.07 : 0.085);
      gl.uniform1f(u.limeA, tile ? (dark ? 0.18 : 0.34) : dark ? 0.12 : 0.24);
      gl.uniform1f(u.zoom, tile ? 2.6 : 2.2);
      gl.uniform1f(u.fade, tile ? 1 : 0);
      gl.uniform2f(u.seed, seed * 3.7, seed * 1.9);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    };

    resize();
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let last = 0;
    const t0 = performance.now() - 12_000; // start mid-swell, not at a symmetric phase
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (now - last < FRAME_MS) return;
      last = now;
      draw((now - t0) / 1000);
    };
    const start = () => {
      if (!raf && !still) raf = requestAnimationFrame(loop);
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };
    const onVisibility = () => (document.hidden ? stop() : start());
    const onResize = () => {
      resize();
      draw((performance.now() - t0) / 1000);
    };

    draw(12);
    canvas.dataset.ready = "1";
    start();
    window.addEventListener("resize", onResize);
    document.addEventListener("visibilitychange", onVisibility);
    const ro = tile ? new ResizeObserver(onResize) : null;
    ro?.observe(canvas);
    return () => {
      stop();
      ro?.disconnect();
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [variant, seed]);

  // redraw the still frame on a theme switch when not animating
  useEffect(() => {
    const c = ref.current;
    if (c?.dataset.ready && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      window.dispatchEvent(new Event("resize"));
    }
  }, [mode]);

  return <canvas ref={ref} className={variant === "tile" ? "shader-tile" : "shader-bg"} aria-hidden />;
}
