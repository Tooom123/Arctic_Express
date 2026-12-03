/** GET /api/v1/wallet/entries → [{ side, amount, created_at, transaction_id }] in CREEM order (oldest first) (MONEY; CREEM ledger). */
import { walletOf } from "@/billing/accounts";
import { entries } from "@/lib/creem/client";
import { handle, json, requireAccount } from "@/api/http";

export const GET = handle(async (req: Request) => {
  const a = await requireAccount(req);
  if (a instanceof Response) return a;
  const limit = Math.min(100, Math.max(1, Number(new URL(req.url).searchParams.get("limit")) || 50));
  return json(await entries(walletOf(a), limit));
});
