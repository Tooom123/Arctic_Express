import { config } from "@/lib/config";
import { handleCreemEvent, verifyCreemSignature, type CreemEvent } from "@/lib/creem/webhooks";

/** CREEM webhook: read the RAW body, verify the signature, answer 200 fast. */
export async function POST(req: Request): Promise<Response> {
  const raw = await req.text();
  if (!verifyCreemSignature(raw, req.headers.get("creem-signature"), config.CREEM_WEBHOOK_SECRET)) {
    return new Response("invalid signature", { status: 401 });
  }
  const event = JSON.parse(raw) as CreemEvent;
  await handleCreemEvent(event); // TODO(MONEY): idempotent (table webhook_events)
  return new Response("ok");
}
