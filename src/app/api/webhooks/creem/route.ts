import { config } from "@/lib/config";
import { handleCreemEvent, verifyCreemSignature, type CreemEvent } from "@/lib/creem/webhooks";

/** CREEM webhook (MONEY): read the RAW body, verify the HMAC signature, handle idempotently, answer 200 fast. */
export async function POST(req: Request): Promise<Response> {
  const raw = await req.text();
  if (!verifyCreemSignature(raw, req.headers.get("creem-signature"), config.CREEM_WEBHOOK_SECRET)) {
    return new Response("invalid signature", { status: 401 });
  }
  let event: CreemEvent;
  try {
    event = JSON.parse(raw) as CreemEvent;
  } catch {
    return new Response("invalid json", { status: 400 });
  }
  try {
    const result = await handleCreemEvent(event);
    return Response.json({ ok: true, result });
  } catch (e) {
    // 500 → CREEM retries later; credit idempotency keys make the retry safe.
    console.error("[webhook] failed", event.id, e);
    return new Response("handler error", { status: 500 });
  }
}
