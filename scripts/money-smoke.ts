/**
 * MONEY smoke test (CREEM test mode): account → welcome credits → reserve → idempotent reserve → 402 with
 * checkout_url → simulated checkout.completed webhook → settle (partial refund) → certificate sign/verify.
 * Usage: DATABASE_PATH=/tmp/x.sqlite npx tsx --env-file=.env scripts/money-smoke.ts
 */
import { createAccount } from "@/billing/accounts";
import { estimateCredits, getBalance, reserve, settle } from "@/billing/credits";
import { signReport, verifyCertificate } from "@/billing/certificate";
import { handleCreemEvent } from "@/lib/creem/webhooks";
import { billingDb } from "@/billing/store";

const bench = { universe: [{ id: "A", label: "A" }, { id: "B", label: "B" }, { id: "C", label: "C" }, { id: "D", label: "D" }, { id: "E", label: "E" }], creditsPerStepItem: 1 };

async function main() {
  const { account, apiKey } = await createAccount("agent", { label: "smoke agent" });
  console.log("account", account.id, "key", apiKey.slice(0, 6) + "…", "balance", await getBalance(account));
  const est = estimateCredits(bench, 4);
  const r1 = await reserve(account, "idem-1", "run_smoke_1", est);
  console.log("reserve", est, "→", r1, "balance", await getBalance(account));
  const r1b = await reserve(account, "idem-1", "run_smoke_1b", est);
  console.log("same idempotency key →", r1b);
  const r2 = await reserve(account, "idem-2", "run_smoke_2", 200);
  console.log("reserve 600 (over daily cap) →", await reserve(account, "idem-3", "run_smoke_3", 600));
  console.log("reserve 200 →", "payment" in r2 ? { ...r2.payment, checkout_url: r2.payment.checkout_url.slice(0, 40) + "…" } : r2);
  // simulate the CREEM webhook for the checkout created by the 402
  const co = billingDb().prepare(`SELECT checkout_id, pack FROM billing_checkouts WHERE account_id = ? ORDER BY created_at DESC`).get(account.id) as { checkout_id: string; pack: string };
  const ev = { id: `evt_smoke_${Date.now()}`, eventType: "checkout.completed", object: { id: co.checkout_id, metadata: { account_id: account.id, pack: co.pack } } };
  console.log("webhook →", await handleCreemEvent(ev), "| replay →", await handleCreemEvent(ev), "| balance", await getBalance(account));
  const s = await settle(account, { id: "run_smoke_1", status: "done", currentStep: 2 }, bench);
  console.log("settle after 2 of 4 steps →", s, "balance", await getBalance(account));
  console.log("settle again (idempotent) →", await settle(account, { id: "run_smoke_1", status: "done", currentStep: 2 }, bench));
  const cert = signReport({
    runId: "run_smoke_1", benchmarkId: "mini", kind: "dev", agentId: "demo", period: { from: "2025-07-01", to: "2025-07-28" },
    equity: [], rawReturnPct: 4.2, provenReturnPct: 1.1, score: 61, attemptPenalty: 0,
    counters: { decisions: 10, hits: 6, provenDecisions: 4, lookedIntoFuture: 3, cheated: 2, memoryOnly: 4, invented: 1 },
    bySource: [], calibration: [], diagnosis: [], recommendations: [], cost: { keenableUsd: 0.1, llmUsd: 0.01, totalUsd: 0.11 }, creditsCharged: s.charged,
  });
  console.log("certificate", cert.summaryHash.slice(0, 12), "verify →", verifyCertificate("run_smoke_1").valid);
  billingDb().prepare(`UPDATE billing_certificates SET summary = replace(summary, '"score":61', '"score":99') WHERE run_id = 'run_smoke_1'`).run();
  console.log("tampered certificate verify →", verifyCertificate("run_smoke_1").valid);
}
main().catch((e) => { console.error(e); process.exit(1); });
