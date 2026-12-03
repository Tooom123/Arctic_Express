/**
 * GET  /api/v1/agents/:agentId/config → { config, versions }
 * POST /api/v1/agents/:agentId/config  AgentConfigPatch (+ optional "reason") → { config } (version + 1)
 * (MONEY, §11). Only declared parameters, within bounds. Only the owner can edit; the shared "demo" agent is read-only.
 */
import { getConfig, listVersions, ownerOf, updateConfig } from "@/agents/autopilot/configs";
import { body, err, handle, json, requireAccount } from "@/api/http";

type Ctx = { params: Promise<{ agentId: string }> };

export const GET = handle(async (req: Request, ctx: Ctx) => {
  const { agentId } = await ctx.params;
  const v = Number(new URL(req.url).searchParams.get("version")) || undefined;
  const cfg = getConfig(agentId, v);
  if (!cfg) return err(404, "unknown_agent");
  return json({ config: cfg, versions: listVersions(agentId) });
});

export const POST = handle(async (req: Request, ctx: Ctx) => {
  const a = await requireAccount(req);
  if (a instanceof Response) return a;
  const { agentId } = await ctx.params;
  const owner = ownerOf(agentId);
  if (owner === undefined && agentId !== "demo") return err(404, "unknown_agent");
  if (owner !== a.id) return err(403, "not_your_agent", "Create your own hosted agent with POST /api/v1/accounts (agentId in the response).");
  const b = (await body<Record<string, unknown>>(req)) ?? {};
  const { reason, ...patch } = b;
  const r = updateConfig(agentId, patch, typeof reason === "string" ? reason : undefined);
  if (!r.ok) return err(400, r.error);
  return json({ config: r.config });
});
