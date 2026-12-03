/**
 * The benchmarks as cards (owner: SHOW), server component: per card the name, what it tests in one line,
 * the price and a CTA. Trend Sources first (full-width flagship), then the live catalog benchmarks with their price per run (same formula as the server:
 * estimateCredits = steps x items x creditsPerStepItem) and a link to their best recorded honest run.
 */
import type { Benchmark } from "@/contracts/types";
import { Button } from "@astryxdesign/core/Button";
import { listRecorded } from "@/api/recorded";
import { estimateCredits } from "@/bench/catalog";
import { loadTrendSources } from "@/bench/trend-sources-data";
import trendSourcesBenchmark from "../../../data/benchmarks/trend-sources/benchmark.json";
import { PRODUCTS } from "@/billing/products";
import { SAMPLE_BENCHMARKS } from "../_fixtures/benchmarks";
import { isRedTeam } from "../_lib/format";
import h from "../home.module.css";
import { SectionHead } from "./home/Blocks";

interface CardData {
  id: string;
  name: string;
  tests: string;
  price: string;
  href: string | null;
  cta: string;
}

const n = (v: number) => v.toLocaleString("en-US");

/** What each benchmark tests, in one plain line; also the display order of the catalog cards. */
const TESTS: Record<string, string> = {
  markets: "Weekly calls on 10 AI stocks, with dated proof.",
  mini: "Markets, in one month.",
  trends: "Will a topic blow up in the next 2 weeks?",
  year: "Mini's assets over a full year.",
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
      price: `${n(credits)} credits · ${n(b.universe.length)} questions${perCredit ? ` · about €${Math.round(credits * perCredit)}` : ""}`,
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
      price: `${n(credits)} credits per run${perCredit ? ` · about €${(credits * perCredit).toFixed(credits * perCredit < 10 ? 2 : 0)}` : ""}`,
      href: best ? `/runs/${best.runId}` : null,
      cta: "See the best run",
    };
  });

  const flagship = trendSourcesCard(perCredit);

  return (
    <section className={`aura ${h.section} ${h.tinted}`}>
      <SectionHead title="Benchmarks" line="Questions about the past, on the web as it was." />

      {flagship && <Card c={flagship} flagship />}

      <div className={h.cards}>
        {cards.map((c) => (
          <Card key={c.id} c={c} />
        ))}
      </div>

      {next.length > 0 && <p className={h.next}>Coming next: {next.map((b) => b.name).join(", ")}</p>}
    </section>
  );
}

function Card({ c, flagship = false }: { c: CardData; flagship?: boolean }) {
  return (
    <article className={`glass ${h.card}${flagship ? ` ${h.flagship}` : ""}`}>
      <div className={h.cardBody}>
        {flagship && <span className={h.tag}>Flagship</span>}
        <h3 className={h.cardName}>{c.name}</h3>
        <p className={h.cardTests}>{c.tests}</p>
      </div>
      <div className={h.cardFoot}>
        <span className={h.price}>{c.price}</span>
        {c.href && <Button variant={flagship ? "primary" : "secondary"} size={flagship ? "md" : "sm"} label={c.cta} href={c.href} />}
      </div>
    </article>
  );
}
