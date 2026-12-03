/**
 * Pricing (owner: SHOW). Every number comes from code: run prices from the live catalog with the server's estimate
 * formula (steps × items × creditsPerStepItem), packs and the Fund subscription from src/billing/products.ts.
 */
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
import { RunPrices, type PriceRow } from "./RunPrices";
import s from "./pricing.module.css";

export const metadata = { title: "Pricing — HINDSIGHT" };
export const dynamic = "force-dynamic";

const eur = (cents: number) => `€${(cents / 100).toLocaleString("en-US", { maximumFractionDigits: cents % 100 ? 2 : 0 })}`;
const n = (x: number) => x.toLocaleString("en-US");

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
    "hindsight": {
      "type": "http",
      "url": "${origin}/api/mcp",
      "headers": { "Authorization": "Bearer hs_…" }
    }
  }
}`;

  return (
    <main className="shell">
      <VStack gap={10}>
        <VStack gap={2}>
          <Heading level={1}>Pricing</Heading>
          <Text color="secondary">
            Pay per run in credits. A run is reserved up front; unused credits come back when it ends. New accounts get {n(config.WELCOME_CREDITS)} credits.
          </Text>
        </VStack>

        <div className={s.plans}>
          {PRODUCTS.map((p) => {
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
                {card}
              </div>
            );
          })}
        </div>

        <VStack gap={4}>
          <VStack gap={1}>
            <Heading level={2}>What a run costs</Heading>
            <Text color="secondary">Credits = steps × items × credits per item-step. The same estimate the server reserves.</Text>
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

        <HStack hAlign="between" vAlign="center" wrap="wrap" gap={4}>
          <Text type="supporting" color="secondary">
            Payments by CREEM, test mode. No real card is charged.
          </Text>
          <Button variant="secondary" label="Buy credits / connect" href="/wallet" />
        </HStack>
      </VStack>
    </main>
  );
}
