/**
 * CREEM client (owner: track MONEY). TEST MODE by default (https://test-api.creem.io), header x-api-key.
 * Product/checkout amounts: integers in cents. Customer Credits amounts: strings.
 * Ref: docs/context/context.md §7.1, docs/context/research/sponsor_feasibility.md §2.
 * Pitfalls: a purchase does NOT credit the wallet → our checkout.completed handler calls credit;
 * same idempotency_key + different body → 409; reverse cancels a whole transaction (partial refund = credit).
 */

/** POST /v1/sandboxes without a key (explicit User-Agent) → apiKey, storeId, claimUrl, expiresAt. */
export async function createSandbox(): Promise<{ apiKey: string; storeId: string; claimUrl: string; expiresAt: string }> {
  throw new Error("TODO(MONEY)");
}

export async function createProduct(_p: {
  name: string;
  description: string;
  priceCents: number;
  currency: "EUR" | "USD";
  billingType: "onetime" | "recurring";
  billingPeriod?: "every-month" | "every-year";
}): Promise<{ id: string }> {
  throw new Error("TODO(MONEY): POST /v1/products");
}

export async function createCheckout(_p: {
  productId: string;
  requestId: string;
  metadata: Record<string, string | number>;
  successUrl?: string;
}): Promise<{ id: string; checkoutUrl: string }> {
  throw new Error("TODO(MONEY): POST /v1/checkouts");
}

// --- Customer Credits (wallets) ---
export async function createCustomer(_p: { externalId: string; email?: string }): Promise<{ id: string }> {
  throw new Error("TODO(MONEY)");
}
export async function createCreditsAccount(_customerId: string, _unitLabel: string): Promise<{ id: string }> {
  throw new Error("TODO(MONEY): POST /v1/customer-credits/accounts");
}
export async function credit(_accountId: string, _amount: string, _reference: string, _idempotencyKey: string): Promise<{ transactionId: string }> {
  throw new Error("TODO(MONEY)");
}
/** 422 insufficient_balance → { ok: false } (the caller answers 402 + checkout_url). */
export async function debit(
  _accountId: string,
  _amount: string,
  _reference: string,
  _idempotencyKey: string,
): Promise<{ ok: boolean; transactionId?: string; remaining?: string }> {
  throw new Error("TODO(MONEY)");
}
export async function reverse(_accountId: string, _transactionId: string): Promise<void> {
  throw new Error("TODO(MONEY)");
}
export async function balance(_accountId: string): Promise<string> {
  throw new Error("TODO(MONEY)");
}
