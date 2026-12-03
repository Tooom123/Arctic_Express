/**
 * POST /api/v1/agents/:agentId/fork → 201 { config } (MONEY, §10/§16). Copies the latest config of an agent you own
 * (or the shared "demo" agent) into a new hosted agent of yours, version 1. Used by the autopilot's parallel branches.
 */
import { createHostedAgent, getConfig, ownerOf } from "@/agents/autopilot/configs";
import { err, handle, json, requireAccount } from "@/api/http";

type Ctx = { params: Promise<{ agentId: string }> };

export const POST = handle(async (req: Request, ctx: Ctx) => {
  const a = await requireAccount(req);
  if (a instanceof Response) return a;
  const { agentId } = await ctx.params;
  const cfg = getConfig(agentId);
  if (!cfg) return err(404, "unknown_agent");
  const owner = ownerOf(agentId);
  if (owner !== null && owner !== a.id) return err(403, "not_your_agent"); // shared agents (demo, baseline) are forkable by anyone
  return json({ config: createHostedAgent(a.id, cfg) }, 201);
});
