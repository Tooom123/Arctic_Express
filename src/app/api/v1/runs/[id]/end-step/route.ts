/** POST /api/v1/runs/:id/end-step → closes the current simulated step (external agents, §6.2). */
import { delegate } from "@/api/pull";
import { handle, requireAccount } from "@/api/http";

export const POST = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const a = await requireAccount(req);
  if (a instanceof Response) return a;
  return delegate(a, (await ctx.params).id, "endStep");
});
