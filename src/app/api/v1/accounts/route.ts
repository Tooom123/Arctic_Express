/** POST /api/v1/accounts { kind: "human" | "agent", label?, email? } → { accountId, apiKey, agentId, balance } (MONEY, §9.2).
 * The API key is shown ONCE. A hosted agent (editable copy of the naive baseline) is created for the account. */
import { createAccount } from "@/billing/accounts";
import { getBalance } from "@/billing/credits";
import { createHostedAgent } from "@/agents/autopilot/configs";
import { body, err, handle, json } from "@/api/http";

export const POST = handle(async (req: Request) => {
  const b = (await body<{ kind?: string; label?: string; email?: string }>(req)) ?? {};
  const kind = b.kind === "human" ? "human" : "agent";
  if (b.label !== undefined && (typeof b.label !== "string" || b.label.length > 80)) return err(400, "invalid_label");
  const { account, apiKey } = await createAccount(kind, { label: b.label, email: typeof b.email === "string" ? b.email : undefined });
  const agent = createHostedAgent(account.id);
  return json({ accountId: account.id, apiKey, agentId: agent.agentId, balance: await getBalance(account) }, 201);
});
