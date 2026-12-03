/**
 * Accounts (owner: MONEY). ARCHITECTURE §9.2: hs_… API keys (stored as sha256), CREEM customer + credits account,
 * welcome credits (idempotency_key welcome_<accountId>), daily spend cap.
 */
import crypto from "node:crypto";
import type { Account } from "@/contracts/types";
import { config } from "@/lib/config";
import * as creem from "@/lib/creem/client";
import { billingDb, nowIso } from "./store";

export const sha256 = (s: string) => crypto.createHash("sha256").update(s).digest("hex");

interface Row {
  id: string;
  kind: Account["kind"];
  label: string | null;
  api_key_hash: string;
  creem_customer_id: string | null;
  creem_credits_account_id: string | null;
  daily_cap: number;
  created_at: string;
}

function toAccount(r: Row): Account {
  return {
    id: r.id,
    kind: r.kind,
    apiKeyHash: r.api_key_hash,
    creemCustomerId: r.creem_customer_id ?? undefined,
    creemCreditsAccountId: r.creem_credits_account_id ?? undefined,
    dailySpendCapCredits: r.daily_cap,
    createdAt: r.created_at,
  };
}

/**
 * Creates the account locally, then its CREEM customer and credits wallet, then grants the welcome credits.
 * The API key is returned ONCE; only its sha256 is stored.
 */
export async function createAccount(
  kind: Account["kind"],
  opts: { label?: string; email?: string } = {},
): Promise<{ account: Account; apiKey: string }> {
  const id = `acct_${crypto.randomBytes(8).toString("hex")}`;
  const apiKey = `hs_${crypto.randomBytes(24).toString("base64url")}`;
  const db = billingDb();
  db.prepare(
    `INSERT INTO billing_accounts (id, kind, label, api_key_hash, daily_cap, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(id, kind, opts.label ?? null, sha256(apiKey), config.DAILY_SPEND_CAP_CREDITS, nowIso());

  const customer = await creem.createCustomer({
    externalId: id,
    email: opts.email ?? `${id}@example.com`,
    name: opts.label ?? (kind === "agent" ? `Agent ${id}` : `User ${id}`),
  });
  const wallet = await creem.createCreditsAccount(customer.id, config.CREEM_CREDITS_UNIT_LABEL);
  db.prepare(`UPDATE billing_accounts SET creem_customer_id = ?, creem_credits_account_id = ? WHERE id = ?`).run(
    customer.id,
    wallet.id,
    id,
  );
  if (config.WELCOME_CREDITS > 0) {
    await creem.credit(wallet.id, String(config.WELCOME_CREDITS), `welcome:${id}`, `welcome_${id}`);
  }
  return { account: getAccount(id)!, apiKey };
}

export function getAccount(id: string): Account | null {
  const r = billingDb().prepare(`SELECT * FROM billing_accounts WHERE id = ?`).get(id) as Row | undefined;
  return r ? toAccount(r) : null;
}

/** `Authorization: Bearer hs_…` → account, or null. */
export async function authenticate(authorizationHeader: string | null): Promise<Account | null> {
  const m = authorizationHeader?.match(/^Bearer\s+(hs_[A-Za-z0-9_-]+)$/);
  if (!m) return null;
  const r = billingDb().prepare(`SELECT * FROM billing_accounts WHERE api_key_hash = ?`).get(sha256(m[1])) as Row | undefined;
  return r ? toAccount(r) : null;
}

/** Same as authenticate, from a raw key (MCP connection parameter). */
export async function authenticateKey(apiKey: string | undefined | null): Promise<Account | null> {
  return apiKey ? authenticate(`Bearer ${apiKey}`) : null;
}

export function walletOf(a: Account): string {
  if (!a.creemCreditsAccountId) throw new Error(`account ${a.id} has no CREEM credits wallet`);
  return a.creemCreditsAccountId;
}
