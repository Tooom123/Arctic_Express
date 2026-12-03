/** CREEM smoke test (MONEY): customer → credits account → credit → debit → insufficient debit → reverse → balance. Test mode only. */
import * as creem from "@/lib/creem/client";
import { config } from "@/lib/config";

async function main() {
  const tag = `smoke-${Date.now()}`;
  const cust = await creem.createCustomer({ externalId: tag, email: `${tag}@example.com` });
  console.log("customer", cust.id);
  const acc = await creem.createCreditsAccount(cust.id, config.CREEM_CREDITS_UNIT_LABEL);
  console.log("credits account", acc.id);
  const c = await creem.credit(acc.id, "30", "welcome", `welcome_${tag}`);
  console.log("credit 30 →", c.transactionId, "balance", await creem.balance(acc.id));
  const c2 = await creem.credit(acc.id, "30", "welcome", `welcome_${tag}`);
  console.log("same idempotency key again →", c2.transactionId, c2.transactionId === c.transactionId ? "(same tx, OK)" : "(DIFFERENT tx!)", "balance", await creem.balance(acc.id));
  const d = await creem.debit(acc.id, "20", "run_x", `reserve_${tag}`);
  console.log("debit 20 →", d, "balance", await creem.balance(acc.id));
  const d2 = await creem.debit(acc.id, "50", "run_y", `reserve2_${tag}`);
  console.log("debit 50 (insufficient) →", d2, "balance", await creem.balance(acc.id));
  const r = await creem.reverse(acc.id, d.transactionId!);
  console.log("reverse debit →", r.transactionId, "balance", await creem.balance(acc.id));
  console.log("entries", (await creem.entries(acc.id)).map((e) => `${e.side} ${e.amount}`).join(", "));
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
