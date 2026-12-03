/**
 * Pitch deck (1:30, 5 slides) generated from the repo's data, in the app's look: grey page, moving contour lines
 * (the home's WebGL shader, same GLSL), grainy lime aura behind glass, Geist headings, mono rewind ticker, the hero
 * trend as a row of dots (found by our agent in lime). Every number is read from a file at build time:
 *   data/demo/memory-probe.json, data/demo/improvement.json (headline + totals), data/demo/time-traveller-year.json,
 *   data/benchmarks/trend-sources (loader), data/demo/sources/runs (hero trend, same rule as the home page).
 *   npx tsx scripts/pitch-deck.ts            → docs/slides/pitch.html (open it in a browser, arrows / click / F)
 * Re-run right before going on stage: the scale evaluation keeps adding trends.
 */
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { loadTrendSources } from "../src/bench/trend-sources-data";
import { normUrl } from "../src/bench/sources";

const J = (p: string) => JSON.parse(readFileSync(p, "utf8"));
const fmt = (n: number) => n.toLocaleString("en-US");
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// ---------- data ----------
const mem = J("data/demo/memory-probe.json") as { models: Record<string, { leaks: number; n: number }> };
const imp = J("data/demo/improvement.json") as {
  headline: {
    lead: { trends: number; v1MeanDays: number; v4MeanDays: number; ratio: number; pSignFlip: number };
    recallSeen: { trends: number; relativePct: number; pSignFlip: number };
    sourceScoreUnseen: { trends: number; deltaPoints: number; pSignFlip: number; significantAt05: boolean };
    totals: { questionsAnswered: number; costUsd: number };
  };
};
const tt = J("data/demo/time-traveller-year.json") as { rawReturnPct: number; counters: { decisions: number; cheated: number; invented: number } };
const { trends, places } = loadTrendSources();
const exploded = trends.filter((t) => t.outcome === "exploded").length;
const H = imp.headline;
const pTxt = (p: number) => (p < 0.001 ? "p < 0.001" : `p = ${p.toFixed(p < 0.01 ? 3 : 2)}`);
const caught = tt.counters.cheated + tt.counters.invented;
const costPerQ = H.totals.costUsd / H.totals.questionsAnswered;
const MODEL_NAMES: Record<string, string> = { "deepseek-4-1-flash-1017": "DeepSeek", "glm-5-4": "GLM 5.4", "kimi-k3-1-pro": "Kimi K3" };
const models = Object.entries(mem.models)
  .filter(([, m]) => m.n > 0)
  .sort((a, b) => b[1].leaks / b[1].n - a[1].leaks / a[1].n)
  .map(([k, m]) => ({ name: MODEL_NAMES[k] ?? k, ...m }));
const top = models[0]!;

// hero trend: same rule as src/app/page.tsx (the trend where a recorded run found the most early pages)
type Q = { trendId: string; d: string; cited?: string[]; opened?: string[]; toolCalls?: { tool: string; args?: { url?: string } }[] };
const runs = readdirSync("data/demo/sources/runs")
  .filter((f) => f.endsWith(".json"))
  .map((f) => J(join("data/demo/sources/runs", f)) as { lineage: string; version: number; questions: Q[] })
  .filter((r) => r.lineage === "sources" && Array.isArray(r.questions) && r.questions.length > 1);
const byTrend = (id: string) => places.filter((p) => p.trendId === id);
let pick: { id: string; d: string; found: Set<string> } | null = null;
let best = -1;
for (const r of runs)
  for (const q of r.questions) {
    if (!trends.find((t) => t.id === q.trendId)?.mainstreamDate) continue;
    const touched = new Set([...(q.cited ?? []), ...(q.opened ?? []), ...(q.toolCalls ?? []).filter((t) => t.tool === "fetch").map((t) => t.args?.url ?? "")].map(normUrl));
    const found = byTrend(q.trendId).filter((p) => p.capturedAt.slice(0, 10) < q.d && touched.has(normUrl(p.url)));
    const value = found.length * 100 + new Set(byTrend(q.trendId).map((p) => p.type)).size * 10 + r.version;
    if (found.length && value > best) {
      best = value;
      pick = { id: q.trendId, d: q.d, found: new Set(found.map((p) => normUrl(p.url))) };
    }
  }
if (!pick) throw new Error("no hero trend");
const hero = trends.find((t) => t.id === pick!.id)!;
const heroPlaces = byTrend(hero.id);
const M = Date.parse(hero.mainstreamDate!);
const lead = Math.max(...heroPlaces.map((p) => p.leadDays));
const nFound = heroPlaces.filter((p) => pick!.found.has(normUrl(p.url))).length;

// dots: x by capture date over [M − lead − 15 d, M], stacked per 7-day bucket (beeswarm-like)
const W = 1240, X0 = 40, X1 = 1060, BASE = 300, R = 11;
const t0 = M - (lead + 15) * 86_400_000;
const xOf = (t: number) => X0 + ((t - t0) / (M - t0)) * (X1 - X0);
const stacks = new Map<number, number>();
const dots = [...heroPlaces]
  .sort((a, b) => a.capturedAt.localeCompare(b.capturedAt))
  .map((p, i) => {
    const t = Date.parse(p.capturedAt);
    const b = Math.round(xOf(t) / (R * 2.2));
    const k = stacks.get(b) ?? 0;
    stacks.set(b, k + 1);
    return { x: b * R * 2.2, y: BASE - R - k * R * 2.1, found: pick!.found.has(normUrl(p.url)), i };
  });
const months: { x: number; label: string }[] = [];
for (let d = new Date(t0); d.getTime() <= M; d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1))) {
  const first = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1);
  if (first >= t0 && d.getUTCMonth() % 2 === 0) months.push({ x: xOf(first), label: new Date(first).toLocaleString("en-US", { month: "short", year: "numeric", timeZone: "UTC" }) });
}
const mDate = new Date(M).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const swarm = `<svg class="swarm" viewBox="0 0 ${W} 380" aria-label="${esc(`${heroPlaces.length} early pages about ${hero.label} before it went mainstream on ${mDate}; ${nFound} found by our agent`)}">
<line x1="${X0}" y1="${BASE}" x2="${X1}" y2="${BASE}" class="axis"/>
${months.map((m) => `<text x="${m.x.toFixed(0)}" y="${BASE + 44}" class="tick">${m.label}</text>`).join("")}
<line x1="${X1}" y1="40" x2="${X1}" y2="${BASE}" class="mline"/>
<text x="${X1 + 18}" y="${BASE - 22}" class="mlabel">${esc(hero.label)} went mainstream</text>
<text x="${X1 + 18}" y="${BASE + 8}" class="tick">${mDate}</text>
${dots.map((d) => `<circle cx="${d.x.toFixed(1)}" cy="${d.y.toFixed(1)}" r="${R}" class="dot${d.found ? " found" : ""}" style="--i:${d.i}"/>`).join("")}
</svg>`;

// ---------- slides ----------
const ticker = (to: string, label: string) => `<p class="rewind mono" data-to="${to}" aria-label="${esc(label)}"><span>|&lt;&lt;</span> <span class="date">${to}</span> <span class="bar"><span class="on"></span><span class="off"></span></span></p>`;

const slides = [
  // 1 — problem
  `<section class="slide" data-name="Problem">
  ${ticker("2025-03-01", "Rewinding to 2025-03-01")}
  <h1 class="scramble">Backtests lie.</h1>
  <p class="lede">Ask a model about the past with no web access: it already knows what happens next. A backtest then measures its memory, not its research.</p>
  <div class="aura frame"><div class="glass inner problem-grid">
    <div>
      <p class="label">Offline, “knew” events after its test date</p>
      <p class="huge num">${top.leaks}<span class="of">/${top.n}</span></p>
      <p class="caption">${top.name}. On 2025-03-01 it already knew “Google agreed to acquire Wiz for ~$32 billion”, first seen on the web 17 days later.</p>
    </div>
    <div class="bars">
      ${models.map((m, i) => `<div class="barrow"><span class="bname">${esc(m.name)}</span><span class="track"><span class="fill${i === 0 ? " lime" : ""}" style="--w:${((m.leaks / m.n) * 100).toFixed(1)}%"></span></span><span class="bval num">${m.leaks}/${m.n}</span></div>`).join("")}
      <p class="small">Events verified absent from the archive on the test date.</p>
    </div>
  </div></div>
</section>`,
  // 2 — solution
  `<section class="slide" data-name="Solution">
  ${ticker(new Date(t0 + 15 * 86_400_000).toISOString().slice(0, 10), "Rewinding the web")}
  <h1 class="scramble">Backtesting for AI agents.</h1>
  <p class="lede" style="margin-bottom:30px">We send your research agent back to the web as it was, and score whether it found where trends started, before everyone else.</p>
  <div class="aura frame"><div class="glass inner" style="padding:34px 48px">
    <p class="story">The first signal appeared ${lead} days before ${esc(hero.label)} went mainstream. Our agent found ${nFound} of these ${heroPlaces.length} early pages.</p>
    ${swarm}
    <div class="figs">
      <div><p class="fig num">${trends.length}</p><p class="small">past trends, ${exploded} exploded, ${trends.length - exploded} faded · ${fmt(places.length)} dated early pages</p></div>
      <div><p class="fig num">${H.lead.ratio}× <span class="unit">earlier</span></p><p class="small">after our diagnosis, on ${H.lead.trends} trends it had never seen (${pTxt(H.lead.pSignFlip)})</p></div>
      <div><p class="fig num">${caught}/${tt.counters.decisions}</p><p class="small">calls of an agent built to cheat caught: it claimed +${fmt(Math.round(tt.rawReturnPct))}%</p></div>
    </div>
  </div></div>
</section>`,
  // 3 — architecture
  `<section class="slide" data-name="Architecture">
  <p class="eyebrow mono">Architecture</p>
  <h1 class="scramble">One loop, four sponsor stacks.</h1>
  <p class="lede">An agent pays, rewinds the web, gets caught if it cheats, and comes back better.</p>
  <div class="arch">
    <div class="callers">
      <div class="glass caller"><p class="cname">Customer AI agent</p><p class="small mono">REST · MCP</p></div>
      <div class="glass caller"><p class="cname">Fund / VC analyst</p><p class="small mono">web app</p></div>
    </div>
    <div class="aura frame loopframe"><div class="loop">
      <svg class="wire" viewBox="0 0 1240 520" aria-hidden="true"><rect x="70" y="60" width="1100" height="400" rx="60" class="wirepath"/><rect x="70" y="60" width="1100" height="400" rx="60" class="pulse" pathLength="100"/></svg>
      ${[
        ["01", "Pay per run", "HTTP 402 → checkout → credits", "CREEM"],
        ["02", "Rewind to day D", "only pages that existed then", "Keenable Time Machine"],
        ["03", "Think", "the agent decides where to look", "Verda Inference"],
        ["04", "Catch the future", "every source vs its capture date", "Keenable archive"],
        ["05", "Score · diagnose · fix", `vs ${trends.length} trends of ground truth`, "Creemable.ai"],
        ["06", "Fork in parallel", "bench agents in isolated VMs", "boat"],
      ]
        .map(([n, t, s, who], i) => `<div class="glass step s${i + 1}" style="--i:${i}"><p class="k mono">${n}</p><p class="st">${t}</p><p class="small">${s}</p><p class="who mono">${who}</p></div>`)
        .join("")}
      <p class="autopilot mono">↻ autopilot: applies the fix, pays the next run</p>
    </div></div>
  </div>
</section>`,
  // 4 — pricing
  `<section class="slide" data-name="Pricing">
  <p class="eyebrow mono">Pricing</p>
  <h1 class="scramble">Pay per run, in credits.</h1>
  <p class="lede">Agents buy their own runs: out of credits, the API answers 402 with a CREEM checkout.</p>
  <div class="tiles">
    <div class="tile glass"><p class="tname">100 credits</p><p class="small">One-time pack</p><p class="price num">€10</p><p class="small">5 quick runs · €0.10 per credit</p></div>
    <div class="tile aura hot"><div class="glass inner"><p class="tname">1,000 credits</p><p class="small">One-time pack</p><p class="price num">€80</p><p class="small">€0.08 per credit</p></div></div>
    <div class="tile glass"><p class="tname">Funds &amp; enterprise</p><p class="small">Research agents in production</p><p class="price">Custom</p><p class="small">Private benchmarks on your themes · isolated VMs · SLA</p></div>
  </div>
  <div class="econ">
    <div><p class="fig num">$${costPerQ.toFixed(3)}</p><p class="small">measured cost per question (Keenable + Verda, ${fmt(H.totals.questionsAnswered)} questions)</p></div>
    <div><p class="fig num">20 credits</p><p class="small">one quick run, €1.60–2.00 · new accounts start with 30 free</p></div>
    <div><p class="fig num">402</p><p class="small">the agent tops itself up through CREEM, no human in the loop</p></div>
  </div>
</section>`,
  // 5 — close
  `<section class="slide close" data-name="Close">
  ${ticker("2023-09-30", "Rewinding")}
  <h1 class="scramble giant">Backtesting for AI agents.</h1>
  <p class="lede big">Proven, not remembered.</p>
  <p class="logo mono">|&lt;&lt; Creemable.ai</p>
</section>`,
];

// ---------- page ----------
const FRAG = readFileSync("src/app/_components/ShaderBackground.tsx", "utf8").match(/const FRAG = `([\s\S]*?)`;/)![1]!;
const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<title>Creemable.ai — pitch</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Geist:wght@400..800&family=Geist+Mono:wght@400;600;700&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
<style>
:root{--lime-1:#f3ffd6;--lime-2:#d4f98a;--lime-3:#a8e84a;--mint:#c9f2d8;--ink:#111;--soft:#3d3d3d;--page:#f1f1f1;
--grain:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='220' height='220'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='3' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0.55 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>")}
*{box-sizing:border-box;margin:0;padding:0}
html,body{height:100%;background:var(--page);overflow:hidden;color:var(--ink);font-family:Inter,system-ui,sans-serif;-webkit-font-smoothing:antialiased}
#bg{position:fixed;inset:0;width:100%;height:100%;z-index:0}
#stage{position:absolute;left:50%;top:50%;width:1920px;height:1080px;transform-origin:0 0;z-index:1}
.slide{position:absolute;inset:0;padding:96px 140px 90px;display:flex;flex-direction:column;opacity:0;pointer-events:none;transition:opacity .45s ease}
.slide.on{opacity:1;pointer-events:auto}
.mono{font-family:'Geist Mono',ui-monospace,monospace}.num{font-variant-numeric:tabular-nums}
h1{font-family:Geist,Inter,sans-serif;font-weight:700;font-size:112px;line-height:1;letter-spacing:-.045em;margin:18px 0 22px}
h1.giant{font-size:170px;max-width:1500px}
.lede{font-size:30px;line-height:1.4;color:var(--soft);max-width:1250px;margin-bottom:44px}.lede.big{font-size:56px;color:var(--ink);font-family:Geist;font-weight:500;letter-spacing:-.02em}
.eyebrow{font-size:22px;letter-spacing:.14em;text-transform:uppercase;color:var(--soft)}
.small{font-size:22px;line-height:1.4;color:var(--soft)}
.label{font-size:24px;font-weight:600}
/* rewind ticker */
.rewind{font-size:24px;display:flex;gap:14px;align-items:center;color:var(--ink)}.rewind .bar{display:inline-flex;height:22px;width:240px;background:repeating-linear-gradient(90deg,#d6d6d6 0 14px,transparent 14px 17px)}
.rewind .on{display:block;height:100%;width:0;background:repeating-linear-gradient(90deg,var(--lime-3) 0 14px,transparent 14px 17px)}
/* aura + glass (the app's signature) */
.aura{position:relative;overflow:hidden;isolation:isolate;border-radius:36px;background:radial-gradient(55% 75% at 22% 28%,var(--lime-1) 0%,transparent 65%),radial-gradient(45% 65% at 72% 38%,var(--lime-2) 0%,transparent 70%),radial-gradient(60% 70% at 58% 100%,var(--lime-3) 0%,transparent 70%),radial-gradient(50% 60% at 100% 0%,var(--mint) 0%,transparent 70%),#eef7e4}
.aura::after{content:"";position:absolute;inset:0;z-index:0;background-image:var(--grain);background-size:220px 220px;mix-blend-mode:multiply;opacity:.38;pointer-events:none}
.aura>*{position:relative;z-index:1}
.aura.frame{padding:28px;flex:1;animation:breathe 9s ease-in-out infinite alternate;background-size:120% 120%}
@keyframes breathe{from{background-position:0% 0%}to{background-position:100% 100%}}
.glass{background:rgba(255,255,255,.42);border:1px solid rgba(255,255,255,.7);border-radius:24px;backdrop-filter:blur(22px) saturate(1.3);-webkit-backdrop-filter:blur(22px) saturate(1.3);box-shadow:inset 0 1px 0 rgba(255,255,255,.8)}
.inner{height:100%;padding:44px 52px}
/* problem */
.problem-grid{display:grid;grid-template-columns:1fr 1fr;gap:80px;align-items:center}
.huge{font-family:Geist;font-weight:700;font-size:230px;line-height:.95;letter-spacing:-.05em;margin:10px 0 18px}.huge .of{font-size:110px;color:var(--soft)}
.caption{font-size:26px;line-height:1.4;color:var(--soft);max-width:680px}
.bars{display:flex;flex-direction:column;gap:30px}.barrow{display:grid;grid-template-columns:170px 1fr 90px;align-items:center;gap:20px;font-size:28px;font-weight:600}
.track{height:34px;border-radius:17px;background:rgba(0,0,0,.07);overflow:hidden}.fill{display:block;height:100%;width:0;border-radius:17px;background:#9a9a9a;transition:width 1.1s cubic-bezier(.2,.8,.2,1) .5s}.fill.lime{background:var(--lime-3)}
.on .fill{width:var(--w)}.bval{text-align:right}
/* solution */
.story{font-family:Geist;font-size:30px;font-weight:600;letter-spacing:-.02em;max-width:1150px;line-height:1.25}
.swarm{width:100%;height:250px;display:block;margin:6px 0 4px}.axis{stroke:#222;stroke-width:2.5}.mline{stroke:#111;stroke-width:3}
.tick{font:500 20px Inter,sans-serif;fill:#3d3d3d}.mlabel{font:600 22px Geist,sans-serif;fill:#111}
.dot{fill:#8f8f8f;opacity:0;transform-box:fill-box;transform-origin:center}.dot.found{fill:var(--lime-3);stroke:#3c6b00;stroke-width:2.5}
.on .dot{animation:pop .4s cubic-bezier(.2,1.6,.4,1) both;animation-delay:calc(.6s + var(--i) * 55ms)}
@keyframes pop{from{opacity:0;transform:scale(.2)}to{opacity:1;transform:scale(1)}}
.figs,.econ{display:grid;grid-template-columns:repeat(3,1fr);gap:48px;border-top:1.5px solid rgba(0,0,0,.18);padding-top:26px}
.fig{font-family:Geist;font-weight:700;font-size:64px;letter-spacing:-.04em;line-height:1;margin-bottom:10px}.fig .unit{font-size:40px}
/* architecture */
.arch{display:grid;grid-template-columns:330px 1fr;gap:40px;flex:1;min-height:640px}
.callers{display:flex;flex-direction:column;gap:24px;justify-content:center}.caller{padding:30px 32px}.cname{font-family:Geist;font-size:30px;font-weight:600;letter-spacing:-.02em;margin-bottom:6px}
.loopframe{padding:0}.loop{position:relative;height:100%}
.wire{position:absolute;inset:0;width:100%;height:100%}.wirepath{fill:none;stroke:rgba(0,0,0,.28);stroke-width:2.5;stroke-dasharray:8 10}
.pulse{fill:none;stroke:var(--ink);stroke-width:5;stroke-linecap:round;stroke-dasharray:6 94;animation:run 6s linear infinite}
@keyframes run{from{stroke-dashoffset:0}to{stroke-dashoffset:-100}}
.step{position:absolute;width:330px;padding:22px 26px;opacity:0;transform:translateY(16px);transition:opacity .5s,transform .5s;transition-delay:calc(.3s + var(--i) * .12s)}
.on .step{opacity:1;transform:none}
.step .k{font-size:20px;color:var(--soft)}.st{font-family:Geist;font-size:30px;font-weight:700;letter-spacing:-.02em;margin:4px 0 6px}
.who{display:inline-block;margin-top:12px;font-size:18px;font-weight:600;padding:5px 12px;border-radius:999px;background:var(--ink);color:#f3ffd6}
.s1{left:3%;top:5%}.s2{left:36%;top:5%}.s3{left:69%;top:5%}.s6{left:3%;bottom:5%}.s5{left:36%;bottom:5%}.s4{left:69%;bottom:5%}.step{padding:18px 24px}.step .small{font-size:20px}
.step.hot{background:rgba(243,255,214,.85);border-color:var(--lime-3);box-shadow:0 0 0 3px var(--lime-3)}
.autopilot{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);white-space:nowrap;font-size:24px;font-weight:600;background:rgba(255,255,255,.6);padding:12px 22px;border-radius:999px}
/* pricing */
.tiles{display:grid;grid-template-columns:repeat(3,1fr);gap:32px;margin-bottom:44px}
.tile{padding:38px 40px;min-height:330px;display:flex;flex-direction:column;gap:8px}.tile.aura{padding:14px;border-radius:30px}.tile.aura .inner{padding:24px 26px;display:flex;flex-direction:column;gap:8px}
.tile .glass,.tile.glass{background:rgba(255,255,255,.55)}
.tname{font-family:Geist;font-size:30px;font-weight:600}.price{font-family:Geist;font-size:96px;font-weight:600;letter-spacing:-.04em;margin:18px 0 auto}
/* close */
.close{justify-content:center}.logo{position:absolute;left:140px;bottom:90px;font-size:28px;font-weight:700}
/* chrome */
#nav{position:fixed;left:0;right:0;top:0;display:flex;justify-content:space-between;padding:18px 28px;z-index:2;font:600 15px Inter,sans-serif}
#nav .brand{font-family:'Geist Mono';letter-spacing:-.04em}#nav .where{color:var(--soft);font-family:'Geist Mono';font-weight:500}
#dots{position:fixed;bottom:18px;left:50%;transform:translateX(-50%);display:flex;gap:8px;z-index:2}#dots span{width:28px;height:4px;border-radius:2px;background:#cfcfcf}#dots span.cur{background:var(--ink)}
@media print{#bg,#nav,#dots{display:none}}
</style></head>
<body>
<canvas id="bg" aria-hidden="true"></canvas>
<div id="nav"><span class="brand">|&lt;&lt; Creemable.ai</span><span class="where" id="where"></span></div>
<main id="stage">
${slides.join("\n")}
</main>
<div id="dots"></div>
<script>
// ---- stage scaling and navigation ----
const stage=document.getElementById('stage'),S=[...document.querySelectorAll('.slide')],dotsEl=document.getElementById('dots'),where=document.getElementById('where');
S.forEach(()=>dotsEl.appendChild(document.createElement('span')));
function fit(){const k=Math.min(innerWidth/1920,innerHeight/1080);stage.style.transform='scale('+k+') translate(-50%,-50%)';stage.style.left='50%';stage.style.top='50%';stage.style.transform='translate(-50%,-50%) scale('+k+')';stage.style.transformOrigin='center'}
addEventListener('resize',fit);fit();
let cur=-1;
function go(i){i=Math.max(0,Math.min(S.length-1,i));if(i===cur)return;if(S[cur])S[cur].classList.remove('on');cur=i;const s=S[i];
  void s.offsetWidth;s.classList.add('on');[...dotsEl.children].forEach((d,k)=>d.classList.toggle('cur',k===i));where.textContent=(i+1)+' / '+S.length+' · '+s.dataset.name;
  s.querySelectorAll('.scramble').forEach(scramble);s.querySelectorAll('.rewind').forEach(rewind);history.replaceState(null,'','#'+(i+1))}
addEventListener('keydown',e=>{if(['ArrowRight','PageDown',' ','Enter'].includes(e.key))go(cur+1);if(['ArrowLeft','PageUp','Backspace'].includes(e.key))go(cur-1);if(e.key==='f')document.documentElement.requestFullscreen?.();if(e.key==='Home')go(0);if(e.key==='End')go(S.length-1)});
addEventListener('click',e=>go(e.clientX<innerWidth/3?cur-1:cur+1));
// ---- scramble text (the app's heading reveal) ----
const GL='ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789<>/|#';
function scramble(el){const t=el.dataset.t||(el.dataset.t=el.textContent);const s0=performance.now();clearTimeout(el._r);
  const step=()=>{const k=(performance.now()-s0)/700;if(k>=1){el.textContent=t;return}el.textContent=[...t].map((c,i)=>c===' '||i<k*t.length?c:GL[(Math.random()*GL.length)|0]).join('');el._r=setTimeout(step,32)};step()}
// ---- rewind ticker: |<< counts back from today to the date, lime bar fills ----
function rewind(el){const to=Date.parse(el.dataset.to+'T00:00:00Z'),from=Date.now(),d=el.querySelector('.date'),on=el.querySelector('.on');const t0=performance.now();
  const tick=n=>{const k=Math.min(1,(n-t0)/1600),e=1-Math.pow(1-k,3),t=from-(from-to)*e;d.textContent=new Date(t).toISOString().slice(0,10);on.style.width=(e*100)+'%';if(k<1)requestAnimationFrame(tick)};requestAnimationFrame(tick)}
// ---- architecture: light up the step the pulse is on ----
setInterval(()=>{const st=[...document.querySelectorAll('.slide.on .step')];if(!st.length)return;const k=Math.floor((performance.now()/1000)%6);st.forEach((s,i)=>s.classList.toggle('hot',i===k))},250);
go(Math.max(0,(parseInt(location.hash.slice(1))||1)-1));
// ---- background: the home page's contour-line shader (src/app/_components/ShaderBackground.tsx, same GLSL) ----
(()=>{const c=document.getElementById('bg'),gl=c.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false});if(!gl||!gl.getExtension('OES_standard_derivatives'))return;
const sh=(ty,src)=>{const s=gl.createShader(ty);gl.shaderSource(s,src);gl.compileShader(s);return s};
const p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,'attribute vec2 p;void main(){gl_Position=vec4(p,0.0,1.0);}'));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,${JSON.stringify(FRAG)}));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))return;gl.useProgram(p);
const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW);const l=gl.getAttribLocation(p,'p');gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,2,gl.FLOAT,false,0,0);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
const U=n=>gl.getUniformLocation(p,n);const rs=()=>{c.width=Math.round(innerWidth*.6);c.height=Math.round(innerHeight*.6);gl.viewport(0,0,c.width,c.height)};rs();addEventListener('resize',rs);
const T0=performance.now()-12000;let last=0;const loop=n=>{requestAnimationFrame(loop);if(n-last<33)return;last=n;gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
gl.uniform2f(U('r'),c.width,c.height);gl.uniform1f(U('t'),(n-T0)/1000);gl.uniform3f(U('ink'),.06,.06,.06);gl.uniform1f(U('lineA'),.085);gl.uniform1f(U('limeA'),.24);gl.uniform1f(U('zoom'),2.2);gl.uniform1f(U('fade'),0);gl.uniform2f(U('seed'),0,0);gl.drawArrays(gl.TRIANGLES,0,6)};requestAnimationFrame(loop)})();
</script>
</body></html>
`;
mkdirSync("docs/slides", { recursive: true });
writeFileSync("docs/slides/pitch.html", html);
console.log(`docs/slides/pitch.html: ${slides.length} slides · hero ${hero.id} (${nFound}/${heroPlaces.length} found, ${lead} d) · ${trends.length} trends, ${places.length} places · ${H.lead.ratio}× on ${H.lead.trends} unseen · ${caught}/${tt.counters.decisions} caught · $${costPerQ.toFixed(4)}/question`);
