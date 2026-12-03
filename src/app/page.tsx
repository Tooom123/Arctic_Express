/** Home (owner: SHOW): the trend-sources question, one real 2024 trend as a timeline, how it works, who it is for, the benchmarks. */
import { Button } from "@astryxdesign/core/Button";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { loadTrendSources } from "@/bench/trend-sources-data";
import { Benchmarks } from "./_components/Benchmarks";
import { TrendTimeline, type TimelinePlace, type TimelineTrend } from "./_components/TrendTimeline";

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
] as const;

function heroTrend(): { trend: TimelineTrend; places: TimelinePlace[] } | null {
  try {
    const { trends, places } = loadTrendSources();
    const exploded = trends.filter((t) => t.outcome === "exploded" && t.mainstreamDate);
    const count = (id: string) => places.filter((p) => p.trendId === id).length;
    // the hero trend: the exploded one whose early places span the most kinds of sources (forum, Reddit, blog…), then the earliest first signal
    const kinds = (id: string) => new Set(places.filter((p) => p.trendId === id).map((p) => p.type)).size;
    const lead = (id: string) => Math.max(0, ...places.filter((p) => p.trendId === id).map((p) => p.leadDays));
    const t = [...exploded].filter((x) => count(x.id) > 0).sort((a, b) => kinds(b.id) - kinds(a.id) || lead(b.id) - lead(a.id))[0];
    if (!t?.mainstreamDate) return null;
    const num = (v: unknown) => (typeof v === "number" ? v : undefined);
    return {
      trend: { label: t.label, mainstreamDate: t.mainstreamDate, peak7DayMeanViews: num(t.peak7DayMeanViews), baselineViews: num(t.baselineViews) },
      places: places
        .filter((p) => p.trendId === t.id)
        .map((p) => {
          const title = (p as unknown as { title?: unknown }).title;
          return { url: p.url, domain: p.domain, type: p.type, capturedAt: p.capturedAt, leadDays: p.leadDays, title: typeof title === "string" ? title : undefined };
        }),
    };
  } catch {
    return null;
  }
}

const rule = { borderTop: "1px solid var(--color-border)", paddingTop: 20 } as const;

export default function Home() {
  const hero = heroTrend();
  return (
    <main className="shell">
      <VStack gap={10} style={{ rowGap: 96 }}>
        <section className="aura" style={{ padding: "64px 56px 48px" }}>
          <VStack gap={10}>
            <VStack gap={5} maxWidth={760}>
              <Heading level={1} type="display-1" textWrap="balance">
                Does your research agent find trends where they start?
              </Heading>
              <Text type="large" color="secondary">
                We send it back to a day before a trend went mainstream and check which early places it reached.
              </Text>
              <HStack gap={3}>
                <Button variant="primary" size="lg" label="Watch a run" href="/sources/demo" />
                <Button variant="secondary" size="lg" label="Pricing" href="/pricing" />
              </HStack>
            </VStack>
            <div className="glass" style={{ padding: "28px 32px 24px" }}>
              {hero ? (
                <VStack gap={4}>
                  <HStack gap={2} align="end">
                    <Text weight="semibold">{hero.trend.label}</Text>
                    <Text type="supporting" color="secondary">
                      {hero.places.length} dated early places, all captured before it went mainstream
                    </Text>
                  </HStack>
                  <TrendTimeline trend={hero.trend} places={hero.places} />
                </VStack>
              ) : (
                <Text color="secondary">The trend ground truth is not available on this server.</Text>
              )}
            </div>
          </VStack>
        </section>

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
          <Grid columns={4} gap={8}>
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
          Keenable Time Machine · CREEM · Verda · boat
        </Text>
      </VStack>
    </main>
  );
}
