/**
 * CREEM webhooks (owner: track MONEY). Header creem-signature = HMAC-SHA256 (hex) of the RAW body.
 * Idempotent handler (events are retried up to 5 times): dedup by event id (table webhook_events), answer 200 fast.
 * Events: checkout.completed (→ credit the pack to metadata.account_id), subscription.paid (→ monthly credits),
 * subscription.canceled, refund.created.
 */
import crypto from "node:crypto";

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

export async function handleCreemEvent(_e: CreemEvent): Promise<void> {
  // TODO(MONEY): checkout.completed → credit(pack) with idempotency_key checkout_<checkoutId> (ARCHITECTURE §9.3)
  throw new Error("TODO(MONEY)");
}
