/**
 * CREEM client (owner: MONEY). TEST MODE by default (https://test-api.creem.io), header x-api-key.
 * Product/checkout amounts: integers in cents. Customer Credits amounts: strings.
 * Ref: https://docs.creem.io (customer-credits, create-product, create-checkout, webhooks).
 * Pitfalls: a purchase does NOT credit the wallet → our checkout.completed handler calls credit;
 * same idempotency_key + different body → 409; reverse cancels a whole transaction (partial refund = credit).
 * Verified on our test key (2026-12-03): products, customers, transactions and customer-credits endpoints answer 200.
 */
import { config } from "@/lib/config";

export class CreemError extends Error {
  constructor(
    public status: number,
    public code: string | undefined,
    message: string,
    public body?: unknown,
  ) {
    super(`CREEM ${status}${code ? ` ${code}` : ""}: ${message}`);
  }
}

type Json = Record<string, unknown>;

async function call<T = Json>(
  method: "GET" | "POST" | "PATCH" | "DELETE",
  path: string,
  body?: Json,
  opts: { apiKey?: string; noAuth?: boolean; retries?: number } = {},
): Promise<T> {
  const url = `${config.CREEM_BASE_URL.replace(/\/$/, "")}${path}`;
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "User-Agent": config.CREEM_USER_AGENT,
  };
  if (!opts.noAuth) headers["x-api-key"] = opts.apiKey ?? config.CREEM_API_KEY;
  const retries = opts.retries ?? 3;
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, { method, headers, body: body ? JSON.stringify(body) : undefined });
    const text = await res.text();
    let data: unknown = undefined;
    try {
      data = text ? JSON.parse(text) : undefined;
    } catch {
      data = text;
    }
    if (res.ok) return data as T;
    const retryable = res.status === 429 || res.status >= 500;
    if (retryable && attempt < retries) {
      const ra = Number(res.headers.get("retry-after"));
      await new Promise((r) => setTimeout(r, Number.isFinite(ra) && ra > 0 ? ra * 1000 : 300 * 2 ** attempt));
      continue;
    }
    const err = (data as { error?: { code?: string; message?: string } } | undefined)?.error;
    const msg = err?.message ?? (typeof data === "object" && data && "message" in data ? String((data as Json).message) : text.slice(0, 300));
    throw new CreemError(res.status, err?.code, msg, data);
  }
}

// ---------- Sandbox ----------

/** POST /v1/sandboxes without a key (explicit User-Agent) → apiKey, storeId, claimUrl, expiresAt. */
export async function createSandbox(): Promise<{ apiKey: string; storeId: string; claimUrl: string; expiresAt: string }> {
  const r = await call<Json>("POST", "/v1/sandboxes", {}, { noAuth: true });
  return {
    apiKey: String(r.apiKey ?? r.api_key ?? ""),
    storeId: String(r.storeId ?? r.store_id ?? ""),
    claimUrl: String(r.claimUrl ?? r.claim_url ?? ""),
    expiresAt: String(r.expiresAt ?? r.expires_at ?? ""),
  };
}

// ---------- Products ----------

export interface ProductInput {
  externalId: string; // idempotent upsert key (POST /v1/products creates or updates the product with this external_id)
  name: string;
  description: string;
  priceCents: number;
  currency: "EUR" | "USD";
  billingType: "onetime" | "recurring";
  billingPeriod?: "every-month" | "every-year";
}

export async function upsertProduct(p: ProductInput): Promise<{ id: string; name: string }> {
  const body: Json = {
    external_id: p.externalId,
    name: p.name,
    description: p.description,
    price: p.priceCents,
    currency: p.currency,
    billing_type: p.billingType,
    tax_mode: "inclusive",
    tax_category: "saas",
  };
  if (p.billingPeriod) body.billing_period = p.billingPeriod;
  const r = await call<Json>("POST", "/v1/products", body);
  const product = (r.product as Json | undefined) ?? r;
  return { id: String(product.id), name: String(product.name ?? p.name) };
}

export async function listProducts(): Promise<{ id: string; name: string; price: number; external_id?: string }[]> {
  const r = await call<{ items?: Json[] }>("GET", "/v1/products/search?page_size=100");
  return (r.items ?? []).map((x) => ({
    id: String(x.id),
    name: String(x.name),
    price: Number(x.price),
    external_id: x.external_id ? String(x.external_id) : undefined,
  }));
}

// ---------- Checkouts ----------

export async function createCheckout(p: {
  productId: string;
  requestId: string;
  metadata: Record<string, string | number>;
  successUrl?: string;
  customer?: { id?: string; email?: string };
}): Promise<{ id: string; checkoutUrl: string }> {
  const body: Json = { product_id: p.productId, request_id: p.requestId, metadata: p.metadata, units: 1 };
  if (p.successUrl) body.success_url = p.successUrl;
  if (p.customer) body.customer = p.customer;
  const r = await call<Json>("POST", "/v1/checkouts", body);
  return { id: String(r.id), checkoutUrl: String(r.checkout_url) };
}

export async function getCheckout(checkoutId: string): Promise<Json> {
  return call<Json>("GET", `/v1/checkouts?checkout_id=${encodeURIComponent(checkoutId)}`);
}

// ---------- Customers ----------

export async function createCustomer(p: { externalId: string; email: string; name?: string }): Promise<{ id: string }> {
  const r = await call<Json>("POST", "/v1/customers", {
    email: p.email,
    external_id: p.externalId,
    name: p.name ?? "",
    suppress_test_mode_emails: true,
  });
  return { id: String(r.id) };
}

// ---------- Customer Credits (wallets) ----------

export async function createCreditsAccount(customerId: string, unitLabel: string, name = "hindsight"): Promise<{ id: string }> {
  const r = await call<Json>("POST", "/v1/customer-credits/accounts", { customer_id: customerId, name, unit_label: unitLabel });
  return { id: String(r.id) };
}

function txId(r: Json): string {
  return String(r.id);
}

export async function credit(accountId: string, amount: string, reference: string, idempotencyKey: string): Promise<{ transactionId: string }> {
  const r = await call<Json>("POST", `/v1/customer-credits/accounts/${accountId}/credit`, {
    amount,
    reference,
    idempotency_key: idempotencyKey,
  });
  return { transactionId: txId(r) };
}

/** 422 insufficient_balance → { ok: false } (the caller answers 402 + checkout_url). */
export async function debit(
  accountId: string,
  amount: string,
  reference: string,
  idempotencyKey: string,
): Promise<{ ok: boolean; transactionId?: string; remaining?: string }> {
  try {
    const r = await call<Json>("POST", `/v1/customer-credits/accounts/${accountId}/debit`, {
      amount,
      reference,
      idempotency_key: idempotencyKey,
    });
    return { ok: true, transactionId: txId(r) };
  } catch (e) {
    if (e instanceof CreemError && (e.code === "insufficient_balance" || e.status === 422)) return { ok: false };
    throw e;
  }
}

export async function reverse(accountId: string, transactionId: string): Promise<{ transactionId: string }> {
  const r = await call<Json>("POST", `/v1/customer-credits/accounts/${accountId}/reverse`, { transaction_id: transactionId });
  return { transactionId: txId(r) };
}

export async function balance(accountId: string): Promise<string> {
  const r = await call<{ balance: string }>("GET", `/v1/customer-credits/accounts/${accountId}/balance`);
  return String(r.balance);
}

export interface CreditEntry {
  id: string;
  transaction_id: string;
  side: "credit" | "debit";
  amount: string;
  created_at: string;
}

export async function entries(accountId: string, limit = 50): Promise<CreditEntry[]> {
  const r = await call<{ data: CreditEntry[] }>("GET", `/v1/customer-credits/accounts/${accountId}/entries?limit=${limit}`);
  return r.data ?? [];
}
