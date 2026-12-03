import { config } from "@/lib/config";
import { handleCreemEvent, verifyCreemSignature, type CreemEvent } from "@/lib/creem/webhooks";

/** Webhook CREEM : lire le corps BRUT, vérifier la signature, répondre 200 vite. */
export async function POST(req: Request): Promise<Response> {
  const raw = await req.text();
  if (!verifyCreemSignature(raw, req.headers.get("creem-signature"), config.CREEM_WEBHOOK_SECRET)) {
    return new Response("invalid signature", { status: 401 });
  }
  const event = JSON.parse(raw) as CreemEvent;
  await handleCreemEvent(event); // TODO(M3): idempotent (table webhook_events)
  return new Response("ok");
}
