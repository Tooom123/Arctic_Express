/**
 * Credits (owner: MONEY). ARCHITECTURE §9.3:
 *   estimate → reserve (CREEM debit, idempotency reserve_<accountId>_<idempotencyKey>)
 *   → 402 PaymentRequired with a checkout_url if the balance is short
 *   → settle (credit back the unused part, refund_<runId>) or reverse the reservation (failed run, no step played).
 * The daily cap is enforced here (local spend ledger). CREEM is the source of truth for balances.
 */
import type { Account, Benchmark, PaymentRequired, Run } from "@/contracts/types";
import { config } from "@/lib/config";
import * as creem from "@/lib/creem/client";
import { walletOf } from "./accounts";
import { packFor, productIdOf, type PackDef, packById } from "./products";
import { billingDb, nowIso, today } from "./store";

export function estimateCredits(b: Pick<Benchmark, "universe" | "creditsPerStepItem">, steps: number): number {
  return steps * b.universe.length * b.creditsPerStepItem;
}

export async function getBalance(a: Account): Promise<number> {
  return Number(await creem.balance(walletOf(a)));
}

export function dailySpent(a: Account): number {
  const r = billingDb().prepare(`SELECT credits FROM billing_spend WHERE account_id = ? AND day = ?`).get(a.id, today()) as
    | { credits: number }
    | undefined;
  return r?.credits ?? 0;
}

function addSpend(accountId: string, credits: number) {
  billingDb()
    .prepare(
      `INSERT INTO billing_spend (account_id, day, credits) VALUES (?, ?, ?)
       ON CONFLICT(account_id, day) DO UPDATE SET credits = credits + excluded.credits`,
    )
    .run(accountId, today(), credits);
}

/**
 * The origin CREEM should send the buyer back to. Only the origin of `returnUrl` is kept (the path is always
 * /wallet?checkout=success), and only when it is APP_URL's origin or a localhost origin; anything else falls back
 * to APP_URL. This keeps the wallet key (stored per origin in the browser) reachable after checkout without
 * opening a redirect to arbitrary sites.
 */
export function returnOrigin(returnUrl: string | undefined, appUrl: string = config.APP_URL): string {
  const fallback = appUrl.replace(/\/$/, "");
  if (!returnUrl) return fallback;
  try {
    const u = new URL(returnUrl);
    if (u.protocol !== "http:" && u.protocol !== "https:") return fallback;
    const app = new URL(fallback);
    if (u.origin === app.origin) return u.origin;
    if (u.hostname === "localhost" || u.hostname === "127.0.0.1") return u.origin;
  } catch {
    /* not a URL */
  }
  return fallback;
}

/** A CREEM checkout for a pack, tied to the account through metadata (the webhook credits it). */
export async function checkoutFor(a: Account, pack: PackDef, returnUrl?: string): Promise<string> {
  const productId = productIdOf(pack);
  if (!productId) throw new Error(`${pack.envVar} is not set (run npm run creem:bootstrap)`);
  const requestId = `co_${a.id}_${pack.id}_${Date.now()}`;
  const co = await creem.createCheckout({
    productId,
    requestId,
    metadata: { account_id: a.id, pack: pack.id },
    successUrl: `${returnOrigin(returnUrl)}/wallet?checkout=success`,
    customer: a.creemCustomerId ? { id: a.creemCustomerId } : undefined,
  });
  billingDb()
    .prepare(
      `INSERT OR REPLACE INTO billing_checkouts (checkout_id, account_id, pack, checkout_url, status, created_at) VALUES (?, ?, ?, ?, 'open', ?)`,
    )
    .run(co.id, a.id, pack.id, co.checkoutUrl, nowIso());
  return co.checkoutUrl;
}

export async function paymentRequired(a: Account, needed: number, balance: number): Promise<PaymentRequired> {
  const pack = packFor(Math.max(1, needed - balance));
  return { error: "insufficient_credits", needed, balance, checkout_url: await checkoutFor(a, pack) };
}

export type ReserveResult =
  | { ok: true; runId: string; reserved: number; existing: boolean }
  | { ok: false; payment: PaymentRequired }
  | { ok: false; dailyCap: { cap: number; spent: number; needed: number } };

interface ReservationRow {
  idempotency_key: string;
  account_id: string;
  run_id: string;
  reserved: number;
  reserve_tx: string | null;
  charged: number | null;
  refund_tx: string | null;
  status: string;
}

/** The run already created for this (account, idempotencyKey), if any: same key = same run, never charged twice. */
export function existingRun(accountId: string, idempotencyKey: string): string | null {
  const r = billingDb()
    .prepare(`SELECT run_id FROM billing_reservations WHERE account_id = ? AND idempotency_key = ?`)
    .get(accountId, idempotencyKey) as { run_id: string } | undefined;
  return r?.run_id ?? null;
}

/**
 * Reserve `credits` for a run. `runId` is the id the run WILL have (the caller creates the run only if ok).
 * Idempotent on (account, idempotencyKey).
 */
export async function reserve(a: Account, idempotencyKey: string, runId: string, credits: number): Promise<ReserveResult> {
  const prior = existingRun(a.id, idempotencyKey);
  if (prior) {
    const row = reservationOf(prior)!;
    return { ok: true, runId: prior, reserved: row.reserved, existing: true };
  }
  const spent = dailySpent(a);
  if (spent + credits > a.dailySpendCapCredits) {
    return { ok: false, dailyCap: { cap: a.dailySpendCapCredits, spent, needed: credits } };
  }
  const wallet = walletOf(a);
  const d = await creem.debit(wallet, String(credits), `run:${runId}:reserve`, `reserve_${a.id}_${idempotencyKey}`);
  if (!d.ok) {
    const balance = await getBalance(a);
    return { ok: false, payment: await paymentRequired(a, credits, balance) };
  }
  billingDb()
    .prepare(
      `INSERT INTO billing_reservations (idempotency_key, account_id, run_id, reserved, reserve_tx, status, created_at)
       VALUES (?, ?, ?, ?, ?, 'reserved', ?)`,
    )
    .run(idempotencyKey, a.id, runId, credits, d.transactionId ?? null, nowIso());
  addSpend(a.id, credits);
  return { ok: true, runId, reserved: credits, existing: false };
}

export function reservationOf(runId: string): ReservationRow | null {
  return (billingDb().prepare(`SELECT * FROM billing_reservations WHERE run_id = ?`).get(runId) as ReservationRow | undefined) ?? null;
}

/**
 * Settle at the end of a run. `stepsPlayed × items × price` is due; the rest of the reservation goes back.
 * A failed run with no step played → the whole reservation is reversed. Idempotent.
 */
export async function settle(
  a: Account,
  run: Pick<Run, "id" | "status" | "currentStep">,
  b: Pick<Benchmark, "universe" | "creditsPerStepItem">,
  stepsPlayed = run.currentStep,
): Promise<{ charged: number; refunded: number }> {
  const row = reservationOf(run.id);
  if (!row) return { charged: 0, refunded: 0 };
  if (row.status !== "reserved") return { charged: row.charged ?? 0, refunded: row.reserved - (row.charged ?? 0) };
  const wallet = walletOf(a);
  const db = billingDb();
  if (run.status === "failed" && stepsPlayed === 0 && row.reserve_tx) {
    const r = await creem.reverse(wallet, row.reserve_tx);
    db.prepare(`UPDATE billing_reservations SET status='reversed', charged=0, refund_tx=?, settled_at=? WHERE run_id=?`).run(
      r.transactionId,
      nowIso(),
      run.id,
    );
    addSpend(a.id, -row.reserved);
    return { charged: 0, refunded: row.reserved };
  }
  const due = Math.min(row.reserved, estimateCredits(b, stepsPlayed));
  const refund = row.reserved - due;
  let refundTx: string | null = null;
  if (refund > 0) {
    refundTx = (await creem.credit(wallet, String(refund), `run:${run.id}:refund`, `refund_${run.id}`)).transactionId;
    addSpend(a.id, -refund);
  }
  db.prepare(`UPDATE billing_reservations SET status='settled', charged=?, refund_tx=?, settled_at=? WHERE run_id=?`).run(
    due,
    refundTx,
    nowIso(),
    run.id,
  );
  return { charged: due, refunded: refund };
}

/** Webhook side: grant the credits of a paid pack. Idempotent on the CREEM checkout id. */
export async function grantPack(accountId: string, packId: string, checkoutId: string, wallet: string): Promise<number> {
  const pack = packById(packId);
  if (!pack) throw new Error(`unknown pack ${packId}`);
  await creem.credit(wallet, String(pack.credits), `checkout:${checkoutId}`, `checkout_${checkoutId}`);
  billingDb()
    .prepare(`UPDATE billing_checkouts SET status='completed', completed_at=? WHERE checkout_id=?`)
    .run(nowIso(), checkoutId);
  return pack.credits;
}
