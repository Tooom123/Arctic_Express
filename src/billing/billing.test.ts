/**
 * Billing idempotency tests (owner: MONEY). CREEM is replaced by an in-memory ledger that honours idempotency keys
 * like the real Customer Credits API (same key = same transaction, never applied twice; 422 when short).
 */
import crypto from "node:crypto";
import { beforeAll, describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.DATABASE_PATH = `${process.env.TMPDIR ?? "/tmp"}/hindsight-billing-test-${process.pid}-${Date.now()}.sqlite`;
  process.env.RUN_SIGNING_SECRET = "test-signing-secret";
  process.env.WELCOME_CREDITS = "30";
  process.env.DAILY_SPEND_CAP_CREDITS = "500";
  process.env.CREEM_PRODUCT_ID_CREDITS_100 = "prod_test_100";
  process.env.CREEM_PRODUCT_ID_CREDITS_1000 = "prod_test_1000";
  process.env.CREEM_PRODUCT_ID_FUND_MONTHLY = "prod_test_fund";
});

const ledger = vi.hoisted(() => {
  const balances = new Map<string, number>();
  const txs = new Map<string, { id: string; wallet: string; delta: number }>(); // by idempotency key
  const byId = new Map<string, { wallet: string; delta: number; reversed?: boolean }>();
  const calls = { debit: 0, credit: 0, reverse: 0 };
  const apply = (wallet: string, delta: number, key: string) => {
    const seen = txs.get(key);
    if (seen) return seen.id;
    const id = `cct_${Math.random().toString(36).slice(2)}`;
    txs.set(key, { id, wallet, delta });
    byId.set(id, { wallet, delta });
    balances.set(wallet, (balances.get(wallet) ?? 0) + delta);
    return id;
  };
  return { balances, txs, byId, calls, apply };
});

vi.mock("@/lib/creem/client", () => ({
  createCustomer: async (p: { externalId: string }) => ({ id: `cust_${p.externalId}` }),
  createCreditsAccount: async (customerId: string) => ({ id: `cca_${customerId}` }),
  createCheckout: async (p: { productId: string; requestId: string }) => ({
    id: `ch_${p.requestId}`,
    checkoutUrl: `https://creem.io/test/checkout/${p.productId}/ch_${p.requestId}`,
  }),
  credit: async (wallet: string, amount: string, _ref: string, key: string) => {
    ledger.calls.credit++;
    return { transactionId: ledger.apply(wallet, Number(amount), key) };
  },
  debit: async (wallet: string, amount: string, _ref: string, key: string) => {
    ledger.calls.debit++;
    if (!ledger.txs.has(key) && (ledger.balances.get(wallet) ?? 0) < Number(amount)) return { ok: false };
    return { ok: true, transactionId: ledger.apply(wallet, -Number(amount), key) };
  },
  reverse: async (wallet: string, txId: string) => {
    ledger.calls.reverse++;
    const t = ledger.byId.get(txId)!;
    return { transactionId: ledger.apply(wallet, -t.delta, `reverse_${txId}`) };
  },
  balance: async (wallet: string) => String(ledger.balances.get(wallet) ?? 0),
  entries: async () => [],
}));

import type { Account, Report } from "@/contracts/types";
import { createAccount, walletOf } from "./accounts";
import { getBalance, reserve, reservationOf, settle } from "./credits";
import { canonicalJson, signReport, verifyCertificate } from "./certificate";
import { billingDb } from "./store";
import { handleCreemEvent, verifyCreemSignature } from "@/lib/creem/webhooks";
import { patchSchema } from "@/agents/autopilot/configs";

const bench = { universe: [{ id: "A" }, { id: "B" }, { id: "C" }], creditsPerStepItem: 1 } as never; // 3 credits per step
let acct: Account;

beforeAll(async () => {
  acct = (await createAccount("agent", { label: "test" })).account;
});

describe("accounts", () => {
  it("creates a CREEM wallet with the welcome credits, once", async () => {
    expect(await getBalance(acct)).toBe(30);
    expect([...ledger.txs.keys()].filter((k) => k === `welcome_${acct.id}`)).toHaveLength(1);
  });
});

describe("reserve", () => {
  it("is idempotent on (account, idempotencyKey): one debit, same run", async () => {
    const a = await reserve(acct, "idem-1", "run_a", 12);
    const b = await reserve(acct, "idem-1", "run_other", 12);
    expect(a).toMatchObject({ ok: true, runId: "run_a", reserved: 12, existing: false });
    expect(b).toMatchObject({ ok: true, runId: "run_a", reserved: 12, existing: true });
    expect(await getBalance(acct)).toBe(18);
  });

  it("returns a 402 body with a checkout URL when the balance is short, and debits nothing", async () => {
    const r = await reserve(acct, "idem-big", "run_big", 400);
    expect(r.ok).toBe(false);
    if (r.ok || !("payment" in r) || !r.payment) throw new Error("expected payment");
    expect(r.payment.checkout_url).toMatch(/^https:\/\/creem\.io\/test\/checkout\//);
    expect(r.payment.needed).toBe(400);
    expect(await getBalance(acct)).toBe(18);
    expect(reservationOf("run_big")).toBeNull();
  });

  it("enforces the daily cap before touching the wallet", async () => {
    const debits = ledger.calls.debit;
    const r = await reserve(acct, "idem-cap", "run_cap", 600);
    expect(r.ok).toBe(false);
    expect("dailyCap" in r && r.dailyCap).toBeTruthy();
    expect(ledger.calls.debit).toBe(debits);
  });
});

describe("settle", () => {
  it("refunds the unplayed part once, even if called twice", async () => {
    // run_a reserved 12 = 4 steps × 3 items; only 2 steps played → 6 due, 6 back.
    const s1 = await settle(acct, { id: "run_a", status: "done", currentStep: 2 }, bench, 2);
    const s2 = await settle(acct, { id: "run_a", status: "done", currentStep: 2 }, bench, 2);
    expect(s1).toEqual({ charged: 6, refunded: 6 });
    expect(s2).toEqual({ charged: 6, refunded: 6 });
    expect(await getBalance(acct)).toBe(24);
  });

  it("reverses the whole reservation when a run fails before any step", async () => {
    await reserve(acct, "idem-fail", "run_fail", 9);
    expect(await getBalance(acct)).toBe(15);
    const s = await settle(acct, { id: "run_fail", status: "failed", currentStep: 0 }, bench, 0);
    expect(s).toEqual({ charged: 0, refunded: 9 });
    expect(await getBalance(acct)).toBe(24);
    expect(reservationOf("run_fail")?.status).toBe("reversed");
  });
});

describe("CREEM webhook", () => {
  it("verifies the HMAC of the raw body", () => {
    const raw = '{"id":"evt_1"}';
    const sig = crypto.createHmac("sha256", "whsec").update(raw).digest("hex");
    expect(verifyCreemSignature(raw, sig, "whsec")).toBe(true);
    expect(verifyCreemSignature(raw + " ", sig, "whsec")).toBe(false);
    expect(verifyCreemSignature(raw, sig, "")).toBe(false);
    expect(verifyCreemSignature(raw, null, "whsec")).toBe(false);
  });

  it("credits a paid pack once: duplicate event and a second event for the same checkout are no-ops", async () => {
    const before = await getBalance(acct);
    const ev = (id: string) => ({
      id,
      eventType: "checkout.completed",
      object: { id: "ch_paid_1", product: { id: "prod_test_100" }, customer: { id: acct.creemCustomerId }, metadata: { account_id: acct.id, pack: "credits_100" } },
    });
    expect(await handleCreemEvent(ev("evt_a"))).toMatch(/^credited 100/);
    expect(await handleCreemEvent(ev("evt_a"))).toMatch(/^duplicate/);
    await handleCreemEvent(ev("evt_b")); // CREEM redelivery with a new event id: the credit key is the checkout id
    expect(await getBalance(acct)).toBe(before + 100);
  });

  it("finds the account by CREEM customer when metadata is missing", async () => {
    const before = await getBalance(acct);
    const r = await handleCreemEvent({ id: "evt_c", eventType: "checkout.completed", object: { id: "ch_paid_2", product: "prod_test_100", customer: acct.creemCustomerId } });
    expect(r).toMatch(/^credited 100/);
    expect(await getBalance(acct)).toBe(before + 100);
  });

  it("does not credit a subscription on checkout.completed (only on subscription.paid)", async () => {
    const before = await getBalance(acct);
    const r = await handleCreemEvent({
      id: "evt_sub",
      eventType: "checkout.completed",
      object: { id: "ch_sub", product: { id: "prod_test_fund" }, metadata: { account_id: acct.id, pack: "fund_monthly" } },
    });
    expect(r).toMatch(/subscription\.paid/);
    expect(await getBalance(acct)).toBe(before);
  });
});

describe("certificate", () => {
  const report = {
    runId: "run_cert",
    benchmarkId: "mini",
    kind: "dev",
    period: { from: "2025-07-01", to: "2025-07-22" },
    score: 42,
    counters: { decisions: 3 },
    rawReturnPct: 5,
    provenReturnPct: 2,
    creditsCharged: 6,
  } as unknown as Omit<Report, "certificate">;

  it("canonical JSON is key-order independent", () => {
    expect(canonicalJson({ b: 1, a: { d: 2, c: [1, { f: 1, e: 2 }] } })).toBe(canonicalJson({ a: { c: [1, { e: 2, f: 1 }], d: 2 }, b: 1 }));
  });

  it("verifies a signed report and detects tampering", () => {
    signReport(report);
    expect(verifyCertificate("run_cert").valid).toBe(true);
    billingDb()
      .prepare(`UPDATE billing_certificates SET summary = replace(summary, '"provenReturnPct":2', '"provenReturnPct":20') WHERE run_id = ?`)
      .run("run_cert");
    expect(verifyCertificate("run_cert").valid).toBe(false);
    expect(verifyCertificate("run_unknown").valid).toBe(false);
  });
});

describe("update_config patches", () => {
  it("accepts declared parameters within bounds only", () => {
    expect(patchSchema.safeParse({ maxToolCallsPerStep: 6, preferDomains: ["reuters.com"] }).success).toBe(true);
    expect(patchSchema.safeParse({ maxToolCallsPerStep: 99 }).success).toBe(false);
    expect(patchSchema.safeParse({ code: "process.exit()" }).success).toBe(false);
    expect(patchSchema.safeParse({ preferDomains: ["https://evil.example/path"] }).success).toBe(false);
  });
});

// Keep the wallet helper referenced (sanity: accounts map to their own CREEM wallet).
it("each account has its own wallet", () => expect(walletOf(acct)).toBe(`cca_cust_${acct.id}`));
