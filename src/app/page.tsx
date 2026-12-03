/** Home (owner: SHOW): the trend-sources question, one real 2024 trend as a timeline, how it works, who it is for, the benchmarks. */
import { Button } from "@astryxdesign/core/Button";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { loadTrendSources } from "@/bench/trend-sources-data";
import { Benchmarks } from "./_components/Benchmarks";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { normUrl } from "@/bench/sources";
import { TrendTimeline, type TimelineAgent, type TimelinePlace, type TimelineTrend } from "./_components/TrendTimeline";
import { modelDisplay } from "./_lib/format";

export const dynamic = "force-dynamic";

const STEPS = [
  ["We mapped where past trends started", "For each 2024 trend, the dated pages that carried it before it went mainstream."],
  ["Your agent searches the web as it was on day D", "Only pages that existed that day. No hindsight, no live web."],
  ["You get a source score and the fixes", "Which early places it found, which it missed, and why."],
] as const;

const AUDIENCE = [
  ["Funds", "Know if your research agent sees a theme before the market does."],
  ["VCs", "Check that your scouting agent reads the forums and repos, not only the press."],
  ["Brands", "Spot the next consumer wave where it starts, months ahead."],
  ["Agent builders", "Prove your research agent finds early sources, with a score anyone can replay."],
  ["AI labs", "The same environment to evaluate and train research agents."],
] as const;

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

/** The scale, read from the data: ground truth (loader: core set + shards) and the proof checker's labelled eval. */
function scale(): { value: string; label: string }[] {
  const out: { value: string; label: string }[] = [];
  const n = (x: number) => x.toLocaleString("en-US");
  try {
    const { trends, places } = loadTrendSources();
    const up = trends.filter((t) => t.outcome === "exploded").length;
    out.push({ value: n(trends.length), label: "past trends" });
    out.push({ value: `${n(up)} · ${n(trends.length - up)}`, label: "took off · faded" });
    out.push({ value: n(places.length), label: "dated early places" });
  } catch {
    /* no ground truth on this server */
  }
  try {
    const ev = JSON.parse(readFileSync(join(process.cwd(), "data/demo/time-eval.json"), "utf8")) as { metrics?: { falseAccusationRate?: { k: number; n: number } } };
    const f = ev.metrics?.falseAccusationRate;
    if (f) out.push({ value: n(f.k), label: `false accusations on ${n(f.n)} honest cases` });
  } catch {
    /* eval not recorded */
  }
  return out;
}

const rule = { borderTop: "1px solid var(--color-border)", paddingTop: 20 } as const;

export default function Home() {
  const hero = heroTrend();
  const stats = scale();
  return (
    <main className="shell">
      <VStack gap={10} style={{ rowGap: 96 }}>
        <section className="aura" style={{ padding: "64px 56px 48px" }}>
          <VStack gap={10}>
            <VStack gap={5} maxWidth={760}>
              <Text color="secondary">Does your research agent find trends where they start?</Text>
              <Heading level={1} type="display-1" textWrap="balance">
                Backtesting for research agents.
              </Heading>
              <Text type="large" color="secondary">
                We send your agent back to the web as it was, and score whether it found the places where trends started, before everyone else.
              </Text>
              <HStack gap={3}>
                <Button variant="primary" size="lg" label="Watch a run" href="/sources/demo" />
                <Button variant="secondary" size="lg" label="Pricing" href="/pricing" />
              </HStack>
            </VStack>
            <div className="glass" style={{ padding: "28px 32px 24px" }}>
              {hero ? (
                <VStack gap={4}>
                  <VStack gap={1}>
                    <Text type="large" weight="semibold">
                      {hero.story}
                    </Text>
                    <Text type="supporting" color="secondary">
                      {hero.legend}
                    </Text>
                  </VStack>
                  <TrendTimeline trend={hero.trend} places={hero.places} agent={hero.agent} />
                </VStack>
              ) : (
                <Text color="secondary">The trend ground truth is not available on this server.</Text>
              )}
            </div>
          </VStack>
        </section>

        {stats.length > 0 && (
          <Grid columns={stats.length} gap={8}>
            {stats.map((x) => (
              <VStack key={x.label} gap={1} style={rule}>
                <Text type="display-2" hasTabularNumbers>
                  {x.value}
                </Text>
                <Text color="secondary">{x.label}</Text>
              </VStack>
            ))}
          </Grid>
        )}

        <Text type="large" textWrap="balance" style={{ maxWidth: 860 }}>
          A backtesting environment for research agents: a time-locked web, an automatic reward against ground truth, and protection against reward hacking.
        </Text>

        <VStack gap={6}>
          <Heading level={2}>How it works</Heading>
          <Grid columns={3} gap={8}>
            {STEPS.map(([title, line], i) => (
              <VStack key={title} gap={2} style={rule}>
                <Text type="code" color="secondary">
                  {String(i + 1).padStart(2, "0")}
                </Text>
                <Text type="large" weight="semibold">
                  {title}
                </Text>
                <Text color="secondary">{line}</Text>
              </VStack>
            ))}
          </Grid>
        </VStack>

        <VStack gap={6}>
          <Heading level={2}>Who it is for</Heading>
          <Grid columns={5} gap={8}>
            {AUDIENCE.map(([who, line]) => (
              <VStack key={who} gap={1} style={rule}>
                <Text weight="semibold">{who}</Text>
                <Text color="secondary">{line}</Text>
              </VStack>
            ))}
          </Grid>
        </VStack>

        <Benchmarks />

        <Text type="supporting" color="secondary">
          Hindsight · Backtesting for research agents. · Keenable Time Machine · CREEM · Verda · boat
        </Text>
      </VStack>
    </main>
  );
}
