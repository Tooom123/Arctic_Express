/**
 * POST /api/v1/runs/:id/tools/:tool  (now | search | fetch | submit_decision) — the web of day D (external agents, §4.1).
 * Header X-Keenable-Key: the agent's own Keenable key (Keenable terms; never stored or logged).
 */
import { delegate } from "@/api/pull";
import { body, err, handle, requireAccount } from "@/api/http";

const TOOLS = ["now", "search", "fetch", "submit_decision"];

export const POST = handle(async (req: Request, ctx: { params: Promise<{ id: string; tool: string }> }) => {
  const a = await requireAccount(req);
  if (a instanceof Response) return a;
  const { id, tool } = await ctx.params;
  if (!TOOLS.includes(tool)) return err(404, "unknown_tool", TOOLS);
  const args = (await body<Record<string, unknown>>(req)) ?? {};
  return delegate(a, id, "callTool", tool, args, req.headers.get("x-keenable-key") ?? undefined);
});
