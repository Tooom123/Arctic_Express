/** GET /api/v1/autopilot/:id → { session } (MONEY). Public read, like runs: ids are unguessable. */
import { getSession } from "@/agents/autopilot";
import { err, handle, json } from "@/api/http";

export const GET = handle(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const s = getSession(id);
  return s ? json({ session: s.session }) : err(404, "unknown_session");
});
