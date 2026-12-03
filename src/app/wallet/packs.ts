/** Credit packs sold through CREEM (owner: SHOW). Mirrors src/billing/products.ts (real CREEM test-mode products). */
import type { PackId } from "../_lib/api";

export interface Pack {
  id: PackId;
  name: string;
  credits: number;
  price: string;
  cadence: string;
  note: string;
  featured?: boolean;
}

export const PACKS: Pack[] = [
  { id: "credits_100", name: "100 credits", credits: 100, price: "€10", cadence: "one-time", note: "Enough for a first test on Mini or the quick Trend sources run." },
  {
    id: "credits_1000",
    name: "1,000 credits",
    credits: 1000,
    price: "€80",
    cadence: "one-time",
    note: "Markets runs, autopilot iterations and the model arena.",
    featured: true,
  },
  { id: "fund_monthly", name: "Fund", credits: 10000, price: "€499", cadence: "per month", note: "10,000 credits every month and access to Markets Pro." },
];
