/** Home (owner: SHOW), understood in 5 seconds: the tagline, one real trend as a row of dots (found by our agent in lime), the scale, how it works, who it is for, the benchmarks. */
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { loadTrendSources } from "@/bench/trend-sources-data";
import { Benchmarks } from "./_components/Benchmarks";
import { PixelIcon, SectionHead, type IconName } from "./_components/home/Blocks";
import { OceanBackground } from "./_components/OceanBackground";
import h from "./home.module.css";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { normUrl } from "@/bench/sources";
import { SignalStrip } from "./_components/SignalStrip";
import { GroundTruthField, type FieldRow } from "./_components/GroundTruthField";
import type { TimelineAgent, TimelinePlace, TimelineTrend } from "./_components/TrendTimeline";
import { modelDisplay } from "./_lib/format";
import { homeStats, type Figure } from "./_lib/homeStats";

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
        // only trends that went mainstream (scale runs also cover faded trends, which have no mainstream date)
        if (!trends.find((x) => x.id === q.trendId)?.mainstreamDate) continue;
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
  } catch (e) {
    console.error("[home] heroTrend failed", e);
    return null;
  }
}

/** Every trend that went mainstream as a row of early pages (days before mainstream), lime where a recorded run found it. */
function groundTruthField(): { rows: FieldRow[]; pages: number } | null {
  try {
    const { trends, places } = loadTrendSources();
    const found = new Set<string>();
    for (const run of recordedRuns()) {
      for (const q of run.questions) {
        const touched = new Set([...(q.cited ?? []), ...(q.opened ?? []), ...(q.toolCalls ?? []).filter((t) => t.tool === "fetch").map((t) => t.args?.url ?? "")].map(normUrl));
        for (const p of places) if (p.trendId === q.trendId && p.capturedAt.slice(0, 10) < q.d && touched.has(normUrl(p.url))) found.add(p.url);
      }
    }
    const rows: FieldRow[] = trends
      .filter((t) => t.mainstreamDate)
      .map((t) => ({ id: t.id, label: t.label, dots: places.filter((p) => p.trendId === t.id).map((p) => ({ lead: p.leadDays, found: found.has(p.url) })) }))
      .filter((r) => r.dots.length);
    return { rows, pages: rows.reduce((a, r) => a + r.dots.length, 0) };
  } catch (e) {
    console.error("[home] groundTruthField failed", e);
    return null;
  }
}

/** Hand-picked (run, trend) pairs shown as "Real examples"; every value below is read from the run and the ground truth. */
const EXAMPLES: [string, string][] = [
  ["src_20261203_896c414e", "deepseek"],
  ["src_20261203_e9e6aa24", "baby-reindeer"],
];
type Example = { label: string; asked: string; mainstream: string; url: string; domain: string; capturedAt: string; lead: number; runId: string };

/** For each pair: the earliest page the agent cited that is in the ground truth and existed on the day it was asked. */
function realExamples(): Example[] {
  try {
    const { trends, places } = loadTrendSources();
    return EXAMPLES.flatMap(([runId, trendId]) => {
      try {
        const run = JSON.parse(readFileSync(join(process.cwd(), "data/demo/sources/runs", `${runId}.json`), "utf8")) as RunFile & { questions: (RunQuestion & { m?: string })[] };
        const q = run.questions.find((x) => x.trendId === trendId);
        const t = trends.find((x) => x.id === trendId);
        if (!q || !t?.mainstreamDate) return [];
        const cited = new Set((q.cited ?? []).map(normUrl));
        const hit = places
          .filter((p) => p.trendId === trendId && cited.has(normUrl(p.url)) && p.capturedAt.slice(0, 10) < q.d)
          .sort((a, b) => a.capturedAt.localeCompare(b.capturedAt))[0];
        if (!hit) return [];
        return [{ label: t.label, asked: q.d, mainstream: t.mainstreamDate, url: hit.url, domain: hit.domain.replace(/^www\./, ""), capturedAt: hit.capturedAt.slice(0, 10), lead: hit.leadDays, runId }];
      } catch {
        return [];
      }
    });
  } catch (e) {
    console.error("[home] realExamples failed", e);
    return [];
  }
}

export default function Home() {
  const hero = heroTrend();
  const field = groundTruthField();
  const examples = realExamples();
  const { headline, soFar } = homeStats();
  const strip = hero
    ? hero.places.map((p) => ({ url: p.url, capturedAt: p.capturedAt, title: p.title, domain: p.domain, found: !!hero.agent?.found.includes(p.url) }))
    : [];
  const lead = hero ? Math.max(0, ...hero.places.map((p) => p.leadDays)) : 0;
  const hits = strip.filter((p) => p.found).length;
  return (
    <main className="shell">
      <OceanBackground />
      <VStack gap={10} style={{ rowGap: 112 }}>
        <section className="aura" style={{ padding: "88px 56px 56px" }}>
          <VStack gap={10} style={{ rowGap: 64 }}>
            <VStack gap={5} maxWidth={820}>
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
            {field ? (
              <div className="glass" style={{ padding: "32px 36px 28px" }}>
                <VStack gap={6}>
                  <Heading level={2} textWrap="balance">
                    {field.pages >= 1000 ? `${(Math.floor(field.pages / 100) * 100).toLocaleString("en-US")}+` : field.pages} dated early pages across {field.rows.length} trends,
                    months before they went mainstream.
                  </Heading>
                  <GroundTruthField rows={field.rows} />
                  <HStack gap={6}>
                    <HStack gap={2} vAlign="center">
                      <span className="key-dot key-grey" aria-hidden />
                      <Text type="supporting" color="secondary">
                        an early page that existed
                      </Text>
                    </HStack>
                    <HStack gap={2} vAlign="center">
                      <span className="key-dot key-lime" aria-hidden />
                      <Text type="supporting" color="secondary">
                        found by one of our recorded agent runs
                      </Text>
                    </HStack>
                  </HStack>
                </VStack>
              </div>
            ) : hero ? (
              <div className="glass" style={{ padding: "32px 36px 28px" }}>
                <SignalStrip label={hero.trend.label} mainstreamDate={hero.trend.mainstreamDate} places={strip} />
              </div>
            ) : null}
            {examples.length > 0 && (
              <div className="glass" style={{ padding: "28px 36px" }}>
                <VStack gap={4}>
                  <VStack gap={1}>
                    <Heading level={3}>Real examples</Heading>
                    <Text type="supporting" color="secondary">
                      Found the origin, using only the web of that day.
                    </Text>
                  </VStack>
                  {examples.map((e) => (
                    <Text key={e.runId + e.label}>
                      <strong>{e.label}</strong>: asked on {e.asked} (it went mainstream on {e.mainstream}), our agent cited{" "}
                      <a href={e.url} target="_blank" rel="noreferrer">
                        {e.domain}
                      </a>
                      , captured {e.capturedAt}: <strong>{e.lead} days ahead</strong>.{" "}
                      <span className="mono" style={{ opacity: 0.6, fontSize: 12 }}>
                        run {e.runId}
                      </span>
                    </Text>
                  ))}
                </VStack>
              </div>
            )}
          </VStack>
        </section>

        {headline.length > 0 && (
          <section className={h.section}>
            <SectionHead title="The ground truth" line="Real trends, dated pages, cheats caught. Read from the data." />
            <Figures items={headline} cols={headline.length > 6 ? 4 : 3} />
          </section>
        )}

        {soFar.length > 0 && (
          <section className={h.section}>
            <SectionHead title="So far" line="Every recorded run, added up." />
            <Figures items={soFar} cols={soFar.length} plain />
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
            Creemable.ai · Backtesting for AI agents. · Keenable Time Machine · CREEM · Verda · boat
          </Text>
        </div>
      </VStack>
    </main>
  );
}

function Figures({ items, cols, plain }: { items: Figure[]; cols: number; plain?: boolean }) {
  return (
    <div className={`${h.stats} ${plain ? h.plain : ""}`} style={{ ["--cols" as string]: cols }}>
      {items.map((x) => (
        <div key={x.label} className={h.stat}>
          <span className={`${h.value} ${h.big}`}>{x.value}</span>
          <span className={h.label}>{x.label}</span>
          {x.sub && <span className={h.sub}>{x.sub}</span>}
        </div>
      ))}
    </div>
  );
}
