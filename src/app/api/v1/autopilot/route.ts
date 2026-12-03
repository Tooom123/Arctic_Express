/**
 * POST /api/v1/autopilot { agentId, benchmarkId, maxIterations?, maxCredits?, parallelBranches? } → 202 { session }
 * (MONEY, §10). The autopilot pays with the caller's own key, through the same public API (402 → stops, checkout_url).
 */
import { z } from "zod";
import { startAutopilot } from "@/agents/autopilot";
import { ownerOf } from "@/agents/autopilot/configs";
import { body, err, handle, json, requireAccount } from "@/api/http";
import { config } from "@/lib/config";

const schema = z
  .object({
    agentId: z.string().min(1),
    benchmarkId: z.string().min(1),
    maxIterations: z.number().int().min(1).max(8).optional(),
    maxCredits: z.number().int().min(1).max(100000).optional(),
    parallelBranches: z.number().int().min(1).max(4).optional(),
  })
  .strict();

export const POST = handle(async (req: Request) => {
  const a = await requireAccount(req);
  if (a instanceof Response) return a;
  const p = schema.safeParse((await body(req)) ?? {});
  if (!p.success) return err(400, "invalid_request", p.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`));
  if (ownerOf(p.data.agentId) !== a.id) return err(403, "not_your_agent", "The autopilot edits the config: use your own hosted agent (agentId from POST /api/v1/accounts).");
  const apiKey = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  // Call ourselves on the origin that received the request (works on any port / deployment).
  const baseUrl = new URL(req.url).origin || config.APP_URL;
  const session = await startAutopilot({ accountId: a.id, apiKey, baseUrl, ...p.data });
  return json({ session }, 202);
});
