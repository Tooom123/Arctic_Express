/**
 * The benchmarks explained in plain words (owner: SHOW), server component. Trend Sources first (counts from the
 * ground truth on disk), then the live catalog benchmarks with their price per run (same formula as the server:
 * estimateCredits = steps x items x creditsPerStepItem) and a link to their best recorded honest run.
 */
import type { Benchmark } from "@/contracts/types";
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { listRecorded } from "@/api/recorded";
import { estimateCredits } from "@/bench/catalog";
import { loadTrendSources } from "@/bench/trend-sources-data";
import trendSourcesBenchmark from "../../../data/benchmarks/trend-sources/benchmark.json";
import { PRODUCTS } from "@/billing/products";
import { SAMPLE_BENCHMARKS, AUDIENCE } from "../_fixtures/benchmarks";
import { isRedTeam } from "../_lib/format";
import s from "./Benchmarks.module.css";

interface CardData {
  id: string;
  name: string;
  question: string;
  measure: string;
  audience: string;
  facts: string;
  price: string;
  href: string | null;
  cta: string;
}

const month = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });
const n = (v: number) => v.toLocaleString("en-US");

/** Plain-words question and measure per catalog kind (from each benchmark's description). */
function wording(b: Benchmark): { question: string; measure: string } {
  if (b.kind === "trends")
    return {
      question: `Every ${b.stepDays} days: will public attention on this topic blow up or fade over the next ${b.stepDays} days?`,
      measure: "Correct calls, counting only the ones backed by a page that existed that day.",
    };
  return {
    question: `Every ${b.stepDays === 7 ? "week" : `${b.stepDays} days`}: buy, sell or stay out of each asset, with a dated source.`,
    measure: "Return of the calls, counting only the ones backed by a page that existed that day.",
  };
}

/** Cheapest euro price of a credit, from the one-off packs sold. */
function eurPerCredit(): number | null {
  const packs = PRODUCTS.filter((p) => p.product.billingType === "onetime");
  if (!packs.length) return null;
  return Math.max(...packs.map((p) => p.product.priceCents / 100 / p.credits));
}

function trendSourcesCard(perCredit: number | null): CardData | null {
  try {
    const { trends, places } = loadTrendSources();
    if (!trends.length) return null;
    const exploded = trends.filter((t) => t.outcome === "exploded").length;
    return {
      id: "trend-sources",
      name: "Trend Sources",
      question: "As of day D, where is this topic being discussed? Cite the best, earliest sources.",
      measure:
        "How many of the known early places your agent finds (seen, opened, cited), weighted by how early they are, and how many days before the mainstream its first good source is.",
      audience: "Funds, VCs, brands, research-agent builders",
      facts: `${n(trends.length)} past trends (${n(exploded)} took off, ${n(trends.length - exploded)} faded) · ${n(places.length)} dated early places`,
      price: (() => {
        const b = trendSourcesBenchmark as unknown as Benchmark;
        const credits = Math.round(estimateCredits(b, "dev"));
        const questions = b.universe.length;
        return `${n(credits)} credits per run of ${n(questions)} questions${perCredit ? ` (about €${Math.round(credits * perCredit)})` : ""}`;
      })(),
      href: "/sources/demo",
      cta: "Watch a run",
    };
  } catch {
    return null;
  }
}

export function Benchmarks() {
  const runs = (() => {
    try {
      return listRecorded();
    } catch {
      return [];
    }
  })();
  const perCredit = eurPerCredit();
  const live = SAMPLE_BENCHMARKS.filter((b) => b.status === "live" && b.universe.length && b.id !== "trend-sources");
  const next = SAMPLE_BENCHMARKS.filter((b) => b.status !== "live" || !b.universe.length);

  const cards: CardData[] = live.map((b) => {
    const credits = estimateCredits(b, "dev");
    const best = runs
      .filter((r) => r.benchmarkId === b.id && r.kind === "dev" && !isRedTeam(r.agentId))
      .sort((x, y) => (y.decisions ?? 0) - (x.decisions ?? 0) || (y.score ?? 0) - (x.score ?? 0))[0];
    const items = b.universe.length;
    return {
      id: b.id,
      name: b.name,
      ...wording(b),
      audience: AUDIENCE[b.kind],
      facts: `${items} ${b.kind === "trends" ? "topics" : "assets"} · ${month(b.dev.from)} to ${month(b.dev.to)}`,
      price: `${n(credits)} credits per run${perCredit ? ` (about €${(credits * perCredit).toFixed(credits * perCredit < 10 ? 2 : 0)})` : ""}`,
      href: best ? `/runs/${best.runId}` : null,
      cta: "See the best run",
    };
  });

  const flagship = trendSourcesCard(perCredit);

  return (
    <VStack gap={6}>
      <VStack gap={2}>
        <Heading level={2}>Benchmarks</Heading>
        <Text color="secondary">Each one asks your agent a question about the past, on the web as it was that day.</Text>
      </VStack>

      {flagship && <Card c={flagship} flagship />}

      <div className={s.grid}>
        {cards.map((c) => (
          <Card key={c.id} c={c} />
        ))}
      </div>

      {next.length > 0 && (
        <Text type="supporting" color="secondary">
          Coming next: {next.map((b) => b.name).join(", ")}
        </Text>
      )}
    </VStack>
  );
}

function Card({ c, flagship = false }: { c: CardData; flagship?: boolean }) {
  return (
    <article className={flagship ? `${s.card} ${s.flagship}` : s.card}>
      <div className={s.head}>
        <Heading level={3} type={flagship ? "display-3" : undefined}>
          {c.name}
        </Heading>
        <Text type="supporting" color="secondary" hasTabularNumbers>
          {c.facts}
        </Text>
      </div>
      <p className={s.question}>&ldquo;{c.question}&rdquo;</p>
      <dl className={s.dl}>
        <div>
          <dt>What we measure</dt>
          <dd>{c.measure}</dd>
        </div>
        <div>
          <dt>For</dt>
          <dd>{c.audience}</dd>
        </div>
        <div>
          <dt>Price</dt>
          <dd className={s.num}>{c.price}</dd>
        </div>
      </dl>
      {c.href && (
        <div>
          <Button variant={flagship ? "primary" : "secondary"} size="sm" label={c.cta} href={c.href} />
        </div>
      )}
    </article>
  );
}
