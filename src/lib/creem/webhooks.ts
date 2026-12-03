/**
 * Webhooks CREEM (owner : M3). En-tête creem-signature = HMAC-SHA256(hex) du CORPS BRUT.
 * Handler idempotent (rejoués jusqu'à 5 fois) : dédoublonner par id d'événement, répondre 200 vite.
 * Événements utiles : checkout.completed, subscription.paid, subscription.canceled, refund.created.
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
  // TODO(M3): checkout.completed → credit(wallet de metadata.account_id) ; si account = prospector → vie++
  throw new Error("TODO(M3)");
}
