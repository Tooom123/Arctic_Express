/** POST /api/v1/checkout { pack: "credits_100" | "credits_1000" | "fund_monthly" } → { checkout_url, pack, credits, priceCents }
 * (MONEY). The checkout.completed webhook credits the pack to the account. */
import { checkoutFor } from "@/billing/credits";
import { packById, PRODUCTS } from "@/billing/products";
import { body, err, handle, json, requireAccount } from "@/api/http";

export const GET = handle(async () =>
  json(PRODUCTS.map((p) => ({ pack: p.id, credits: p.credits, priceCents: p.product.priceCents, currency: p.product.currency, recurring: p.product.billingType === "recurring", name: p.product.name }))),
);

export const POST = handle(async (req: Request) => {
  const a = await requireAccount(req);
  if (a instanceof Response) return a;
  const b = await body<{ pack?: string }>(req);
  const pack = packById(b?.pack ?? "credits_100");
  if (!pack) return err(400, "unknown_pack", PRODUCTS.map((p) => p.id));
  return json({ checkout_url: await checkoutFor(a, pack), pack: pack.id, credits: pack.credits, priceCents: pack.product.priceCents });
});
