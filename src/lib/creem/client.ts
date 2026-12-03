/**
 * Client CREEM (owner : M3). TEST MODE par défaut (https://test-api.creem.io), en-tête x-api-key.
 * Montants produits/checkout : entiers en centimes. Montants Customer Credits : strings.
 * Réf : docs/context/context.md §7.1, docs/context/research/sponsor_feasibility.md §2.
 * Pièges : l'achat ne crédite PAS le wallet → c'est notre handler checkout.completed qui appelle credit ;
 * même idempotency_key + corps différent → 409.
 */

/** POST /v1/sandboxes sans clé (User-Agent explicite) → apiKey, storeId, claimToken, claimUrl, expiresAt. */
export async function createSandbox(): Promise<{ apiKey: string; storeId: string; claimUrl: string; expiresAt: string }> {
  throw new Error("TODO(M3)");
}

export async function createProduct(_p: {
  name: string;
  description: string;
  priceCents: number;
  currency: "EUR" | "USD";
  billingType: "onetime" | "recurring";
  billingPeriod?: "every-month" | "every-year";
}): Promise<{ id: string }> {
  throw new Error("TODO(M3): POST /v1/products");
}

export async function createCheckout(_p: {
  productId: string;
  requestId: string;
  metadata: Record<string, string | number>;
  successUrl?: string;
}): Promise<{ id: string; checkoutUrl: string }> {
  throw new Error("TODO(M3): POST /v1/checkouts");
}

// --- Customer Credits (wallets) ---
export async function createCreditsAccount(_customerId: string, _unitLabel: string): Promise<{ id: string }> {
  throw new Error("TODO(M3): POST /v1/customer-credits/accounts");
}
export async function credit(_accountId: string, _amount: string, _reference: string, _idempotencyKey: string): Promise<void> {
  throw new Error("TODO(M3)");
}
/** 422 insufficient_balance → renvoyer { ok:false } (l'appelant répond 402 + checkout_url). */
export async function debit(_accountId: string, _amount: string, _reference: string, _idempotencyKey: string): Promise<{ ok: boolean; remaining?: string }> {
  throw new Error("TODO(M3)");
}
export async function reverse(_accountId: string, _transactionId: string): Promise<void> {
  throw new Error("TODO(M3)");
}
export async function balance(_accountId: string): Promise<string> {
  throw new Error("TODO(M3)");
}
export async function freeze(_accountId: string): Promise<void> {
  throw new Error("TODO(M3): Prospector mort");
}
export async function unfreeze(_accountId: string): Promise<void> {
  throw new Error("TODO(M3): Prospector ressuscité");
}
