/**
 * CREEM bootstrap (owner: MONEY). ARCHITECTURE §9.1.
 * - If CREEM_API_KEY is empty: creates an agent sandbox store (POST /v1/sandboxes, no key) and prints its key.
 * - Upserts the products by external_id (safe to run again: same products, no duplicates).
 * - PRINTS the values to paste into .env. Never writes them to a versioned file.
 * Usage: npx tsx --env-file=.env scripts/creem-bootstrap.ts
 */
import { config } from "@/lib/config";
import * as creem from "@/lib/creem/client";
import { PRODUCTS } from "@/billing/products";

async function main() {
  if (!config.CREEM_API_KEY || config.CREEM_API_KEY === "creem_test_") {
    const sb = await creem.createSandbox();
    console.log("# New CREEM sandbox store (claim it within 7 days, do not share the claim URL):");
    console.log(`CREEM_API_KEY=${sb.apiKey}`);
    console.log(`CREEM_STORE_ID=${sb.storeId}`);
    console.log(`CREEM_CLAIM_URL=${sb.claimUrl}`);
    process.env.CREEM_API_KEY = sb.apiKey;
    console.log("# Re-run this script with the new key in .env to create the products.");
    return;
  }
  if (!config.CREEM_BASE_URL.includes("test-api")) throw new Error("Refusing to bootstrap outside test mode");
  console.log("# CREEM products (paste into .env):");
  for (const p of PRODUCTS) {
    const r = await creem.upsertProduct(p.product);
    console.log(`${p.envVar}=${r.id}   # ${r.name}`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
