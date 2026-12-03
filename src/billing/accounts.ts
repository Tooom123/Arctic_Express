/**
 * Accounts (owner: track MONEY). ARCHITECTURE §9.2: hs_… API keys (stored as sha256), CREEM customer + credits account,
 * 30 welcome credits (idempotency_key welcome_<accountId>), daily spend cap.
 */
import type { Account } from "@/contracts/types";

export async function createAccount(_kind: Account["kind"]): Promise<{ account: Account; apiKey: string }> {
  throw new Error("TODO(MONEY)");
}

export async function authenticate(_authorizationHeader: string | null): Promise<Account | null> {
  throw new Error("TODO(MONEY)");
}
