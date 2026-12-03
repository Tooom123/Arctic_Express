/** POST /api/v1/accounts { kind: "human" | "agent", label?, email? } → { accountId, apiKey, agentId, balance } (MONEY, §9.2).
 * The API key is shown ONCE. A hosted agent (editable copy of the naive baseline) is created for the account. */
import { createAccount } from "@/billing/accounts";
import { getBalance } from "@/billing/credits";
import { createHostedAgent } from "@/agents/autopilot/configs";
import { body, err, handle, json } from "@/api/http";

// Each account creates a CREEM customer and wallet: cap sign-ups per client IP (in-memory, per server process).
const SIGNUPS_PER_HOUR = 20;
const signups = new Map<string, number[]>();
function tooMany(req: Request): boolean {
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0]!.trim() || req.headers.get("x-real-ip") || "local";
  const now = Date.now();
  const recent = (signups.get(ip) ?? []).filter((t) => now - t < 3_600_000);
  if (recent.length >= SIGNUPS_PER_HOUR) return true;
  signups.set(ip, [...recent, now]);
  return false;
}

export const POST = handle(async (req: Request) => {
  if (tooMany(req)) return err(429, "too_many_signups", `max ${SIGNUPS_PER_HOUR} accounts per hour per client`);
  const b = (await body<{ kind?: string; label?: string; email?: string }>(req)) ?? {};
  const kind = b.kind === "human" ? "human" : "agent";
  if (b.label !== undefined && (typeof b.label !== "string" || b.label.length > 80)) return err(400, "invalid_label");
  const { account, apiKey } = await createAccount(kind, { label: b.label, email: typeof b.email === "string" ? b.email : undefined });
  const agent = createHostedAgent(account.id);
  return json({ accountId: account.id, apiKey, agentId: agent.agentId, balance: await getBalance(account) }, 201);
});
