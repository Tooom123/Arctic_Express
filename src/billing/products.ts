/**
 * Credit packs and subscription sold through CREEM (owner: MONEY). ARCHITECTURE §9.1.
 * Single source of truth for: the bootstrap script, the 402 checkout, and the webhook handler
 * (which pack was bought → how many credits to grant).
 */
import { config } from "@/lib/config";
import type { ProductInput } from "@/lib/creem/client";

export type PackId = "credits_100" | "credits_1000" | "fund_monthly";

export interface PackDef {
  id: PackId;
  credits: number; // credits granted per purchase (or per paid month for the subscription)
  envVar: "CREEM_PRODUCT_ID_CREDITS_100" | "CREEM_PRODUCT_ID_CREDITS_1000" | "CREEM_PRODUCT_ID_FUND_MONTHLY";
  product: ProductInput;
}

export const PRODUCTS: PackDef[] = [
  {
    id: "credits_100",
    credits: 100,
    envVar: "CREEM_PRODUCT_ID_CREDITS_100",
    product: {
      externalId: "hindsight-credits-100",
      name: "Creemable.ai — 100 credits",
      description: "100 backtest credits for your prediction agent (about 3 Mini runs).",
      priceCents: 1000,
      currency: "EUR",
      billingType: "onetime",
    },
  },
  {
    id: "credits_1000",
    credits: 1000,
    envVar: "CREEM_PRODUCT_ID_CREDITS_1000",
    product: {
      externalId: "hindsight-credits-1000",
      name: "Creemable.ai — 1,000 credits",
      description: "1,000 backtest credits: Markets runs, autopilot iterations, model arena.",
      priceCents: 8000,
      currency: "EUR",
      billingType: "onetime",
    },
  },
  {
    id: "fund_monthly",
    credits: 10000,
    envVar: "CREEM_PRODUCT_ID_FUND_MONTHLY",
    product: {
      externalId: "hindsight-fund-monthly",
      name: "Creemable.ai — Fund",
      description: "10,000 credits every month and access to Markets Pro.",
      priceCents: 49900,
      currency: "EUR",
      billingType: "recurring",
      billingPeriod: "every-month",
    },
  },
];

export function productIdOf(pack: PackDef): string {
  return config[pack.envVar];
}

export function packById(id: string): PackDef | undefined {
  return PRODUCTS.find((p) => p.id === id);
}

/** Which pack a CREEM product id is (webhook side). */
export function packByProductId(productId: string): PackDef | undefined {
  return PRODUCTS.find((p) => productIdOf(p) === productId);
}

/** Smallest pack that covers `needed` credits (default for the 402 checkout). */
export function packFor(needed: number): PackDef {
  return PRODUCTS.filter((p) => p.product.billingType === "onetime").find((p) => p.credits >= needed) ?? PRODUCTS[1];
}
