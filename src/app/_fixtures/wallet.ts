/** SAMPLE DATA (owner: SHOW). Wallet shown when /api/v1/balance is not reachable. NOT a real account. */
import type { Balance, WalletEntry } from "../_lib/api";

export const SAMPLE_BALANCE: Balance = { balance: 870, dailySpent: 260, dailyCap: 500 };

export const SAMPLE_ENTRIES: WalletEntry[] = [
  { side: "credit", amount: 30, created_at: "2026-12-03T09:02:00Z", description: "Welcome credits" },
  { side: "debit", amount: 260, created_at: "2026-12-03T10:41:00Z", description: "Reserve: Markets dev run v1" },
  { side: "credit", amount: 1000, created_at: "2026-12-03T10:43:00Z", description: "Purchase: 1,000-credit pack" },
  { side: "debit", amount: 260, created_at: "2026-12-03T10:47:00Z", description: "Reserve: Markets dev run v2" },
  { side: "credit", amount: 20, created_at: "2026-12-03T10:52:00Z", description: "Refund: unplayed steps" },
];

export const PACKS = [
  { id: "credits_100" as const, name: "100 credits", price: "€10", note: "About three Mini runs" },
  { id: "credits_1000" as const, name: "1,000 credits", price: "€80", note: "Markets runs and autopilot iterations" },
  { id: "fund_monthly" as const, name: "Fund", price: "€499 / month", note: "10,000 credits each month and Markets Pro" },
];
