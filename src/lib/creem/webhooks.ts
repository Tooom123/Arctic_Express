/**
 * CREEM webhooks (owner: MONEY). Header creem-signature = HMAC-SHA256 (hex) of the RAW body.
 * Idempotent handler (events are retried up to 5 times): dedup by event id (billing_webhook_events), answer 200 fast.
 * Events: checkout.completed (→ credit the pack to metadata.account_id), subscription.paid (→ monthly credits).
 * Credit idempotency keys are derived from CREEM ids, so even a replay that slips past the dedup never double-credits.
 */
import crypto from "node:crypto";
import { getAccount, walletOf } from "@/billing/accounts";
import { grantPack } from "@/billing/credits";
import { packById, packByProductId } from "@/billing/products";
import { billingDb, nowIso } from "@/billing/store";
import * as creem from "./client";

export function verifyCreemSignature(rawBody: string, signature: string | null, secret: string): boolean {
  if (!signature || !secret) return false;
  const expected = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export interface CreemEvent {
  id: string;
  eventType: string;
  object: Record<string, unknown>;
}

type Obj = Record<string, unknown>;
const str = (v: unknown) => (typeof v === "string" ? v : v && typeof v === "object" && "id" in (v as Obj) ? String((v as Obj).id) : undefined);

function accountByCustomer(customerId: string | undefined) {
  if (!customerId) return null;
  const r = billingDb().prepare(`SELECT id FROM billing_accounts WHERE creem_customer_id = ?`).get(customerId) as { id: string } | undefined;
  return r ? getAccount(r.id) : null;
}

/** Returns a short result string (stored with the event for debugging). */
export async function handleCreemEvent(e: CreemEvent): Promise<string> {
  const db = billingDb();
  const seen = db.prepare(`SELECT result FROM billing_webhook_events WHERE event_id = ?`).get(e.id) as { result: string } | undefined;
  if (seen) return `duplicate (${seen.result})`;

  let result = "ignored";
  const o = e.object ?? {};
  const metadata = (o.metadata as Obj | undefined) ?? {};

  if (e.eventType === "checkout.completed") {
    const checkoutId = String(o.id);
    // Our own record of the checkout (created in billing/credits.checkoutFor) is the fallback if metadata is missing.
    const known = db.prepare(`SELECT account_id, pack FROM billing_checkouts WHERE checkout_id = ?`).get(checkoutId) as
      | { account_id: string; pack: string }
      | undefined;
    const accountId = typeof metadata.account_id === "string" ? metadata.account_id : known?.account_id;
    const productId = str(o.product);
    const pack =
      (typeof metadata.pack === "string" ? packById(metadata.pack) : undefined) ??
      (known ? packById(known.pack) : undefined) ??
      (productId ? packByProductId(productId) : undefined);
    const account = (accountId ? getAccount(accountId) : null) ?? accountByCustomer(str(o.customer));
    if (!account || !pack) {
      result = `skipped: account=${accountId ?? "?"} pack=${pack?.id ?? "?"}`;
    } else if (pack.product.billingType === "recurring") {
      // Subscriptions are credited on subscription.paid only (it also fires for the first payment): no double credit.
      result = `subscription checkout for ${account.id}: credited on subscription.paid`;
    } else {
      const n = await grantPack(account.id, pack.id, checkoutId, walletOf(account));
      result = `credited ${n} to ${account.id}`;
    }
  } else if (e.eventType === "subscription.paid") {
    const accountId = typeof metadata.account_id === "string" ? metadata.account_id : undefined;
    const account = (accountId ? getAccount(accountId) : null) ?? accountByCustomer(str(o.customer));
    const productId = str(o.product);
    const pack = productId ? packByProductId(productId) : undefined;
    const periodKey = String((o.last_transaction_id as string | undefined) ?? (o.current_period_start_date as string | undefined) ?? e.id);
    if (account && pack) {
      await creem.credit(walletOf(account), String(pack.credits), `subscription:${str(o.id)}:${periodKey}`, `sub_${str(o.id)}_${periodKey}`);
      result = `credited ${pack.credits} (subscription period) to ${account.id}`;
    } else {
      result = "skipped: unknown account or product";
    }
  }

  db.prepare(`INSERT OR IGNORE INTO billing_webhook_events (event_id, event_type, received_at, result) VALUES (?, ?, ?, ?)`).run(
    e.id,
    e.eventType,
    nowIso(),
    result,
  );
  return result;
}
