/** GET /api/v1/balance → { balance, dailySpent, dailyCap, unit } (MONEY, §11). */
import { dailySpent, getBalance } from "@/billing/credits";
import { config } from "@/lib/config";
import { handle, json, requireAccount } from "@/api/http";

export const GET = handle(async (req: Request) => {
  const a = await requireAccount(req);
  if (a instanceof Response) return a;
  return json({ accountId: a.id, balance: await getBalance(a), dailySpent: dailySpent(a), dailyCap: a.dailySpendCapCredits, unit: config.CREEM_CREDITS_UNIT_LABEL });
});
