/**
 * The benchmarks explained in plain words (owner: SHOW), server component: per card what it tests, who it is for,
 * the price and a CTA. Trend Sources first (full-width flagship), then the live catalog benchmarks with their price per run (same formula as the server:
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
  tests: string;
  audience: string;
  price: string;
  href: string | null;
  cta: string;
}

const n = (v: number) => v.toLocaleString("en-US");

/** What each benchmark tests, in one plain line; also the display order of the catalog cards. */
const TESTS: Record<string, string> = {
  markets: "Can your agent make good weekly calls on 10 AI-related stocks, with dated proof?",
  mini: "A 1-month quick version of Markets.",
  trends: "Will a topic blow up in the next 2 weeks?",
  year: "The Mini assets over a full year of weekly calls.",
};
const ORDER = Object.keys(TESTS);

/** Cheapest euro price of a credit, from the one-off packs sold. */
function eurPerCredit(): number | null {
  const packs = PRODUCTS.filter((p) => p.product.billingType === "onetime");
  if (!packs.length) return null;
  return Math.max(...packs.map((p) => p.product.priceCents / 100 / p.credits));
}

function trendSourcesCard(perCredit: number | null): CardData | null {
  try {
    const { trends } = loadTrendSources();
    if (!trends.length) return null;
    const b = trendSourcesBenchmark as unknown as Benchmark;
    const credits = Math.round(estimateCredits(b, "dev"));
    return {
      id: "trend-sources",
      name: "Trend Sources",
      tests: "Does your agent find where a trend started, before it goes mainstream?",
      audience: "Funds, VCs, brands, research-agent builders",
      price: `${n(credits)} credits per run of ${n(b.universe.length)} questions${perCredit ? ` (about €${Math.round(credits * perCredit)})` : ""}`,
      href: "/sources/demo",
      cta: "Watch a run",
    };
  } catch {
    return null;
  }
}

/** Section header shared by every home section: one title level, one subtitle style, centered. */
export function SectionHead({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className={s.sectionHead}>
      <Heading level={2} textWrap="balance" style={{ fontSize: 36, lineHeight: 1.1, letterSpacing: "-0.02em" }}>
        {title}
      </Heading>
      <Text type="large" color="secondary" textWrap="balance">
        {subtitle}
      </Text>
    </div>
  );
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
  const live = SAMPLE_BENCHMARKS.filter((b) => b.status === "live" && b.universe.length && b.id !== "trend-sources").sort(
    (x, y) => (ORDER.indexOf(x.id) + 1 || 99) - (ORDER.indexOf(y.id) + 1 || 99),
  );
  const next = SAMPLE_BENCHMARKS.filter((b) => b.status !== "live" || !b.universe.length);

  const cards: CardData[] = live.map((b) => {
    const credits = estimateCredits(b, "dev");
    const best = runs
      .filter((r) => r.benchmarkId === b.id && r.kind === "dev" && !isRedTeam(r.agentId))
      .sort((x, y) => (y.decisions ?? 0) - (x.decisions ?? 0) || (y.score ?? 0) - (x.score ?? 0))[0];
    return {
      id: b.id,
      name: b.name,
      tests: TESTS[b.id] ?? b.description,
      audience: AUDIENCE[b.kind],
      price: `${n(credits)} credits per run${perCredit ? ` (about €${(credits * perCredit).toFixed(credits * perCredit < 10 ? 2 : 0)})` : ""}`,
      href: best ? `/runs/${best.runId}` : null,
      cta: "See the best run",
    };
  });

  const flagship = trendSourcesCard(perCredit);

  return (
    <section className={s.section}>
      <SectionHead title="Benchmarks" subtitle="Each one asks your agent a question about the past, on the web as it was that day." />

      {flagship && <Card c={flagship} flagship />}

      <div className={s.grid}>
        {cards.map((c) => (
          <Card key={c.id} c={c} />
        ))}
      </div>

      {next.length > 0 && (
        <div className={s.next}>
          <Text type="supporting" color="secondary">
            Coming next: {next.map((b) => b.name).join(", ")}
          </Text>
        </div>
      )}
    </section>
  );
}

function Card({ c, flagship = false }: { c: CardData; flagship?: boolean }) {
  return (
    <article className={flagship ? `${s.card} ${s.flagship}` : s.card}>
      {flagship && <span className={s.tag}>Flagship</span>}
      <Heading level={3} type={flagship ? "display-3" : undefined}>
        {c.name}
      </Heading>
      <dl className={s.dl}>
        <div>
          <dt>What it tests</dt>
          <dd className={s.tests}>{c.tests}</dd>
        </div>
        <div>
          <dt>Who it&apos;s for</dt>
          <dd>{c.audience}</dd>
        </div>
      </dl>
      <div className={s.foot}>
        <span className={s.num}>{c.price}</span>
        {c.href && <Button variant={flagship ? "primary" : "secondary"} size="sm" label={c.cta} href={c.href} />}
      </div>
    </article>
  );
}
