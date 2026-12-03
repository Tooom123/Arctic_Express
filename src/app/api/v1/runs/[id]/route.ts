/** GET /api/v1/runs/:id → { run, report?, sample } (MONEY). Readable by run id (ids are random), for the live screen. */
import { getRunRecord } from "@/api/runs";
import { err, handle, json } from "@/api/http";

export const GET = handle(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const r = getRunRecord(id);
  if (!r) return err(404, "unknown_run");
  return json({ run: r.run, report: r.report ?? null, sample: r.sample });
});
