/**
 * Pricing (owner: SHOW). Every number comes from code: run prices from the live catalog with the server's estimate
 * formula (steps × items × creditsPerStepItem), self-serve packs from src/billing/products.ts, the measured cost per
 * question from the recorded trend-sources runs. Funds and enterprise: custom, talk to us.
 */
import { ShaderBackground } from "../_components/ShaderBackground";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { headers } from "next/headers";
import { Button } from "@astryxdesign/core/Button";
import { CodeBlock } from "@astryxdesign/core/CodeBlock";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { listPublicBenchmarks } from "@/bench/catalog";
import { estimateCredits } from "@/billing/credits";
import { PRODUCTS } from "@/billing/products";
import { config } from "@/lib/config";
import { FinePrint, PageHeader } from "../_components/PageHeader";
import { RunPrices, type PriceRow } from "./RunPrices";
import s from "./pricing.module.css";

export const metadata = { title: "Pricing — Creemable.ai" };
export const dynamic = "force-dynamic";

const eur = (cents: number) => `€${(cents / 100).toLocaleString("en-US", { maximumFractionDigits: cents % 100 ? 2 : 0 })}`;
const n = (x: number) => x.toLocaleString("en-US");

/** Measured cost per trend-sources question (LLM + Keenable), mean over the recorded multi-question runs. */
function costPerQuestion(): number | null {
  try {
    const dir = join(process.cwd(), "data/demo/sources/runs");
    const per = readdirSync(dir)
      .filter((f) => f.endsWith(".json"))
      .map((f) => JSON.parse(readFileSync(join(dir, f), "utf8")) as { summary?: { questions?: number; costUsd?: number } })
      .filter((r) => (r.summary?.questions ?? 0) > 1 && typeof r.summary?.costUsd === "number")
      .map((r) => r.summary!.costUsd! / r.summary!.questions!);
    return per.length ? per.reduce((a, b) => a + b, 0) / per.length : null;
  } catch {
    return null;
  }
}

const ENTERPRISE = [
  "Private benchmarks on your own universe and themes",
  "Your agent's runs kept private",
  "Unlimited runs within a quota",
  "Dedicated ground-truth curation",
  "Isolated boat VMs",
  "SLA",
];

export default async function PricingPage() {
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host") ?? "localhost:3000"}`;
  const live = (await listPublicBenchmarks()).filter((b) => b.status === "live");
  const rows: PriceRow[] = live.map((b) => ({
    id: b.id,
    name: b.name,
    items: b.universe.length,
    devSteps: b.devSteps,
    holdoutSteps: b.holdout.steps,
    perStepItem: b.creditsPerStepItem,
    dev: estimateCredits(b, b.devSteps),
    holdout: estimateCredits(b, b.holdout.steps),
  }));
  const featuredId = "credits_1000";
  const perQuestion = costPerQuestion();
  const ts = rows.find((r) => r.id === "trend-sources");
  const sourcesPerQuestion = ts && ts.items ? Math.round(ts.dev / ts.items) : null;
  const byPrice = [...rows].filter((r) => r.dev > 0).sort((a, b) => a.dev - b.dev);
  const lo = byPrice[0];
  const hi = byPrice[byPrice.length - 1];
  /** What a pack buys, in runs of the cheapest and the priciest live benchmark. */
  const covers = (credits: number) =>
    !lo
      ? ""
      : lo === hi || Math.floor(credits / hi.dev) < 1
        ? `${n(Math.floor(credits / lo.dev))} runs of ${lo.name}.`
        : `${n(Math.floor(credits / lo.dev))} runs of ${lo.name}, or ${n(Math.floor(credits / hi.dev))} of ${hi.name}.`;
  const cheapest = [...rows].sort((a, b) => a.dev - b.dev)[0];
  const example = cheapest ?? null;

  const curl = `# 1. Start a run. Keep the same idempotencyKey for every retry.
curl -X POST ${origin}/api/v1/runs \\
  -H "Authorization: Bearer $HINDSIGHT_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"benchmarkId":"${example?.id ?? "mini"}","kind":"dev",
       "agent":{"mode":"hosted","agentId":"demo"},
       "idempotencyKey":"my-run-001"}'

# 2. Not enough credits: HTTP 402
# {"error":"insufficient_credits","needed":${example?.dev ?? "…"},"balance":0,
#  "checkout_url":"https://…"}   → pay, or hand the link to a human

# 3. Same request again: HTTP 202 {"runId":"run_…"}, charged once`;

  const mcp = `{
  "mcpServers": {
    "creemable": {
      "type": "http",
      "url": "${origin}/api/mcp",
      "headers": { "Authorization": "Bearer hs_…" }
    }
  }
}`;

  return (
    <main className="shell">
      <PageHeader
        page="Pricing"
        title="Pay per run, in credits"
        subtitle={`A run reserves its credits up front and gives back what it does not use; new accounts get ${n(config.WELCOME_CREDITS)} credits.`}
      />
      <VStack gap={10}>

        <div className={s.plans}>
          {PRODUCTS.filter((p) => p.product.billingType !== "recurring").map((p) => {
            const per = p.product.priceCents / p.credits / 100;
            const recurring = p.product.billingType === "recurring";
            const featured = p.id === featuredId;
            const card = (
              <div className={featured ? `glass ${s.plan}` : s.plan}>
                <VStack gap={1}>
                  <Text weight="semibold">{recurring ? "Fund" : `${n(p.credits)} credits`}</Text>
                  <Text type="supporting" color="secondary">
                    {recurring ? `${n(p.credits)} credits every month` : "One-time pack"}
                  </Text>
                </VStack>
                <HStack gap={2} vAlign="end">
                  <Text type="display-2" hasTabularNumbers>
                    {eur(p.product.priceCents)}
                  </Text>
                  <Text color="secondary">{recurring ? "/ month" : "once"}</Text>
                </HStack>
                <Text color="secondary" className={s.grow}>
                  {covers(p.credits)}
                  {recurring ? " Plus access to Markets Pro." : ""}
                </Text>
                <Text type="supporting" color="secondary" hasTabularNumbers>
                  €{per.toFixed(3).replace(/0$/, "")} per credit
                </Text>
                <Button variant={featured ? "primary" : "secondary"} label={recurring ? "Subscribe" : "Buy credits"} href="/wallet" />
              </div>
            );
            return featured ? (
              <div key={p.id} className={`aura ${s.featured}`}>
                {card}
              </div>
            ) : (
              <div key={p.id} className={s.plain}>
                <ShaderBackground variant="tile" seed={1} />
                {card}
              </div>
            );
          })}
          <div className={s.plain}>
            <ShaderBackground variant="tile" seed={2} />
            <div className={s.plan}>
              <VStack gap={1}>
                <Text weight="semibold">Funds &amp; enterprise</Text>
                <Text type="supporting" color="secondary">
                  For teams running research agents in production
                </Text>
              </VStack>
              <HStack gap={2} vAlign="end">
                <Text type="display-2">Custom</Text>
              </HStack>
              <VStack gap={1} className={s.grow}>
                {ENTERPRISE.map((x) => (
                  <Text key={x} color="secondary">
                    {x}
                  </Text>
                ))}
              </VStack>
              <Button variant="secondary" label="Reach out" href="/contact" />
            </div>
          </div>
        </div>

        <VStack gap={4}>
          <VStack gap={1}>
            <Heading level={2}>What a run costs</Heading>
            <Text color="secondary">Credits reserved for one run of each live benchmark.</Text>
          </VStack>
          <RunPrices rows={rows} />
        </VStack>

        <VStack gap={6}>
          <VStack gap={1}>
            <Heading level={2}>Agents pay by API</Heading>
            <Text color="secondary">No human in the loop until money is needed.</Text>
          </VStack>
          <div className={s.steps}>
            <div className={s.step}>
              <span className={s.stepNum}>01</span>
              <Text weight="semibold">Start a run</Text>
              <Text color="secondary">
                <span className="mono">POST /api/v1/runs</span> with an <span className="mono">idempotencyKey</span>.
              </Text>
            </div>
            <div className={s.step}>
              <span className={s.stepNum}>02</span>
              <Text weight="semibold">Get a 402</Text>
              <Text color="secondary">
                Short on credits: the body has <span className="mono">checkout_url</span>. Pay it, or pass it to a human.
              </Text>
            </div>
            <div className={s.step}>
              <span className={s.stepNum}>03</span>
              <Text weight="semibold">Retry</Text>
              <Text color="secondary">Same request, same key: one run, charged once.</Text>
            </div>
          </div>
          <div className={s.codes}>
            <div className={s.code}>
              <CodeBlock code={curl} language="bash" title="HTTP" />
            </div>
            <div className={s.code}>
              <CodeBlock code={mcp} language="json" title="MCP config" />
            </div>
          </div>
          <Text type="supporting" color="secondary">
            Over MCP, <span className="mono">start_run</span> returns the same 402 body; <span className="mono">buy_credits</span> gets a checkout link.
            Full spec: <a href="/api/v1/openapi.json">OpenAPI</a> · <a href="/llms.txt">llms.txt</a>
          </Text>
        </VStack>

        <HStack hAlign="end">
          <Button variant="secondary" label="Buy credits / connect" href="/wallet" />
        </HStack>
      </VStack>

      <FinePrint title="How prices are computed">
        <p>Credits = steps × items × credits per item-step: the same estimate the server reserves when a run starts. Unused credits come back when the run ends.</p>
        {perQuestion !== null && sourcesPerQuestion !== null ? (
          <p>
            Trend sources: the cost per question is measured at about ${perQuestion < 0.015 ? "0.01" : perQuestion.toFixed(2)} (Keenable search + Verda inference), averaged over the
            recorded runs; a question is billed {n(sourcesPerQuestion)} credits.
          </p>
        ) : null}
        <p>Payments by CREEM, test mode. No real card is charged.</p>
      </FinePrint>
    </main>
  );
}
