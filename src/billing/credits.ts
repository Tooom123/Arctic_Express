/**
 * Credits (owner: track MONEY). ARCHITECTURE §9.3: estimate → reserve (debit, reserve_<idempotencyKey>) → 402 with
 * checkout_url if insufficient → settle (credit the difference, refund_<runId>) → reverse if failed with no step.
 */
import type { PaymentRequired, Run } from "@/contracts/types";

export async function reserve(_run: Run): Promise<{ ok: true } | { ok: false; payment: PaymentRequired }> {
  throw new Error("TODO(MONEY)");
}

export async function settle(_run: Run): Promise<void> {
  throw new Error("TODO(MONEY)");
}
