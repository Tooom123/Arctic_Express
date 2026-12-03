/** Home (owner: SHOW), understood in 5 seconds: the tagline, one real trend as a row of dots (found by our agent in lime), the scale, how it works, who it is for, the benchmarks. */
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { loadTrendSources } from "@/bench/trend-sources-data";
import { Benchmarks } from "./_components/Benchmarks";
import { PixelIcon, SectionHead, type IconName } from "./_components/home/Blocks";
import { ShaderBackground } from "./_components/ShaderBackground";
import h from "./home.module.css";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { normUrl } from "@/bench/sources";
import { RewindTicker } from "./_components/RewindTicker";
import { SignalStrip } from "./_components/SignalStrip";
import type { TimelineAgent, TimelinePlace, TimelineTrend } from "./_components/TrendTimeline";
import { modelDisplay } from "./_lib/format";

export const dynamic = "force-dynamic";

const STEPS: [IconName, string, string][] = [
  ["calendar", "Map the start", "Dated pages where each trend began."],
  ["rewind", "Rewind the web", "Your agent sees only what existed then."],
  ["score", "Score and fix", "What it found, what it missed, and why."],
];

const AUDIENCE: [IconName, string, string][] = [
  ["funds", "Funds", "See a theme before the market."],
  ["scout", "VCs", "Scout forums and repos early."],
  ["wave", "Brands", "Spot the next wave ahead."],
  ["agent", "Agent builders", "Prove your agent finds sources."],
  ["lab", "AI labs", "Evaluate and train research agents."],
];

type RunQuestion = { trendId: string; d: string; cited?: string[]; opened?: string[]; toolCalls?: { tool: string; args?: { url?: string } }[] };
type RunFile = { runId: string; version: number; lineage?: string; model?: string; questions: RunQuestion[] };

/** Recorded trend-sources runs of the main lineage (data/demo/sources/runs), newest version first. */
function recordedRuns(): RunFile[] {
  try {
    const dir = join(process.cwd(), "data/demo/sources/runs");
    return readdirSync(dir)
      .filter((f) => f.endsWith(".json"))
      .map((f) => JSON.parse(readFileSync(join(dir, f), "utf8")) as RunFile)
      .filter((r) => r.lineage === "sources" && Array.isArray(r.questions) && r.questions.length > 1)
      .sort((x, y) => y.version - x.version);
  } catch {
    return [];
  }
}

const KIND_WORDS: Record<string, string> = { forum: "forums", reddit: "Reddit", hn: "Hacker News", github: "GitHub", blog: "blogs", social: "social media", paper: "papers" };

function heroTrend(): { trend: TimelineTrend; places: TimelinePlace[]; agent?: TimelineAgent; story: string; legend: string } | null {
  try {
    const { trends, places } = loadTrendSources();
    const byTrend = (id: string) => places.filter((p) => p.trendId === id);
    const kinds = (id: string) => new Set(byTrend(id).map((p) => p.type)).size;
    // Prefer a trend a recorded agent run covers: the (trend, run) pair where the agent found the most early places
    // that existed on the day it was asked, then the most kinds of sources. Else the trend with the most kinds.
    let pick: { trendId: string; run: RunFile; q: RunQuestion; found: string[] } | null = null;
    let best = -1;
    for (const run of recordedRuns()) {
      for (const q of run.questions) {
        const touched = new Set([...(q.cited ?? []), ...(q.opened ?? []), ...(q.toolCalls ?? []).filter((t) => t.tool === "fetch").map((t) => t.args?.url ?? "")].map(normUrl));
        const found = byTrend(q.trendId).filter((p) => p.capturedAt.slice(0, 10) < q.d && touched.has(normUrl(p.url))).map((p) => p.url);
        const value = found.length * 100 + kinds(q.trendId) * 10 + run.version;
        if (found.length && value > best) {
          best = value;
          pick = { trendId: q.trendId, run, q, found };
        }
      }
    }
    const exploded = trends.filter((t) => t.outcome === "exploded" && t.mainstreamDate && byTrend(t.id).length);
    const t = (pick && trends.find((x) => x.id === pick!.trendId)) || [...exploded].sort((a, b) => kinds(b.id) - kinds(a.id))[0];
    if (!t?.mainstreamDate) return null;
    const own = byTrend(t.id);
    const num = (v: unknown) => (typeof v === "number" ? v : undefined);
    const peak = num(t.peak7DayMeanViews);
    const base = num(t.baselineViews);
    const lead = Math.max(0, ...own.map((p) => p.leadDays));
    const niche = [...new Set(own.map((p) => p.type))].filter((k) => KIND_WORDS[k]).map((k) => KIND_WORDS[k]);
    const where = niche.length ? `on ${niche.slice(0, 2).join(" and ")}` : `on ${own.length} web pages`;
    return {
      trend: { label: t.label, mainstreamDate: t.mainstreamDate, peak7DayMeanViews: peak, baselineViews: base },
      places: own.map((p) => {
        const title = (p as unknown as { title?: unknown }).title;
        return { url: p.url, domain: p.domain, type: p.type, capturedAt: p.capturedAt, leadDays: p.leadDays, title: typeof title === "string" ? title : undefined };
      }),
      agent: pick
        ? { label: `A recorded agent (v${pick.run.version}${pick.run.model ? `, ${modelDisplay(pick.run.model)}` : ""})`, askedOn: pick.q.d, found: pick.found }
        : undefined,
      story: `${t.label} was discussed ${where} ${lead} days before it went mainstream. Would your research agent have found these pages?`,
      legend: `Each mark is a page that existed at that date, by type of source · solid line: the day it went mainstream${peak && base ? ` (Wikipedia attention ×${Math.round(peak / base)})` : ""}${pick ? " · dashed line: the day the agent was asked" : ""}`,
    };
  } catch {
    return null;
  }
}

/** The scale, read from the data: ground truth (loader: core set + shards) and the proof checker's labelled eval. One number per card. */
function scale(): { value: string; label: string; sub?: string }[] {
  const out: { value: string; label: string; sub?: string }[] = [];
  const n = (x: number) => x.toLocaleString("en-US");
  try {
    const { trends, places } = loadTrendSources();
    const up = trends.filter((t) => t.outcome === "exploded").length;
    out.push({ value: n(trends.length), label: "trends mapped" });
    out.push({ value: n(up), label: "took off" });
    out.push({ value: n(trends.length - up), label: "faded" });
    out.push({ value: n(places.length), label: "dated early pages" });
  } catch {
    /* no ground truth on this server */
  }
  try {
    const ev = JSON.parse(readFileSync(join(process.cwd(), "data/demo/time-eval.json"), "utf8")) as { metrics?: { falseAccusationRate?: { k: number; n: number } } };
    const f = ev.metrics?.falseAccusationRate;
    if (f) out.push({ value: n(f.k), label: "false accusations", sub: `on ${n(f.n)} honest test cases` });
  } catch {
    /* eval not recorded */
  }
  return out;
}

export default function Home() {
  const hero = heroTrend();
  const stats = scale();
  const strip = hero
    ? hero.places.map((p) => ({ url: p.url, capturedAt: p.capturedAt, title: p.title, domain: p.domain, found: !!hero.agent?.found.includes(p.url) }))
    : [];
  const lead = hero ? Math.max(0, ...hero.places.map((p) => p.leadDays)) : 0;
  const firstSignal = hero?.places.map((p) => p.capturedAt.slice(0, 10)).sort()[0];
  const hits = strip.filter((p) => p.found).length;
  return (
    <main className="shell">
      <ShaderBackground />
      <VStack gap={10} style={{ rowGap: 112 }}>
        <section className="aura" style={{ padding: "88px 56px 56px" }}>
          <VStack gap={10} style={{ rowGap: 64 }}>
            <VStack gap={5} maxWidth={820}>
              {firstSignal && <RewindTicker to={firstSignal} />}
              <Heading level={1} type="display-1" textWrap="balance" style={{ fontSize: "clamp(48px, 6vw, 84px)", lineHeight: 1.02, letterSpacing: "-0.03em" }}>
                Backtesting for AI agents.
              </Heading>
              <Text type="large" color="secondary" textWrap="balance">
                We send your research agent back to the web as it was, and score whether it found where trends started, before everyone else.
              </Text>
              <span>
                <Button variant="primary" size="lg" label="Watch a run" href="/sources/demo" />
              </span>
            </VStack>
            {hero && (
              <div className="glass" style={{ padding: "32px 36px 28px" }}>
                <VStack gap={6}>
                  <Heading level={2} textWrap="balance">
                    The first signal appeared {lead} days before {hero.trend.label} went mainstream.
                    {hero.agent ? ` Our agent found ${hits} of these ${strip.length} early pages.` : ""}
                  </Heading>
                  <SignalStrip label={hero.trend.label} mainstreamDate={hero.trend.mainstreamDate} places={strip} />
                  <HStack gap={6}>
                    <HStack gap={2} vAlign="center">
                      <span className="key-dot key-grey" aria-hidden />
                      <Text type="supporting" color="secondary">
                        an early page that existed
                      </Text>
                    </HStack>
                    {hero.agent && (
                      <HStack gap={2} vAlign="center">
                        <span className="key-dot key-lime" aria-hidden />
                        <Text type="supporting" color="secondary">
                          found by the agent
                        </Text>
                      </HStack>
                    )}
                  </HStack>
                </VStack>
              </div>
            )}
          </VStack>
        </section>

        {stats.length > 0 && (
          <section className={h.section}>
            <SectionHead title="The ground truth" line="Real trends, dated pages, checked automatically." />
            <div className={h.stats} style={{ ["--cols" as string]: stats.length }}>
              {stats.map((x) => (
                <div key={x.label} className={h.stat}>
                  <span className={h.value}>{x.value}</span>
                  <span className={h.label}>{x.label}</span>
                  {x.sub && <span className={h.sub}>{x.sub}</span>}
                </div>
              ))}
            </div>
          </section>
        )}

        <section className={`${h.section} ${h.band}`}>
          <SectionHead title="How it works" line="On the web exactly as it was that day." />
          <ol className={h.steps}>
            {STEPS.map(([icon, title, line], i) => (
              <li key={title} className={h.step}>
                <div className={h.stepTop}>
                  <PixelIcon name={icon} />
                  <span className={h.index}>{String(i + 1).padStart(2, "0")}</span>
                </div>
                <span className={h.itemTitle}>{title}</span>
                <span className={h.itemLine}>{line}</span>
              </li>
            ))}
          </ol>
        </section>

        <section className={h.section}>
          <SectionHead title="Who it is for" />
          <div className={h.audience}>
            {AUDIENCE.map(([icon, who, line]) => (
              <div key={who} className={h.tile}>
                <span className={h.iconBox}>
                  <PixelIcon name={icon} />
                </span>
                <span className={h.itemTitle}>{who}</span>
                <span className={h.itemLine}>{line}</span>
              </div>
            ))}
          </div>
        </section>

        <Benchmarks />

        <div className={h.footer}>
          <Text type="supporting" color="secondary">
            Hindsight · Backtesting for AI agents. · Keenable Time Machine · CREEM · Verda · boat
          </Text>
        </div>
      </VStack>
    </main>
  );
}
