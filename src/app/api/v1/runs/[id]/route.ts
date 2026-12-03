/**
 * GET /api/v1/runs/:id → { run, report?, sample, recorded } (MONEY). Readable by run id (ids are random).
 * Falls back to a recorded run (data/demo/runs, recorded by the HARNESS orchestrator): recorded = true, and its
 * report is not signed by this server.
 */
import { getRunRecord } from "@/api/runs";
import { getRecorded } from "@/api/recorded";
import { err, handle, json } from "@/api/http";

export const GET = handle(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const r = getRunRecord(id);
  if (r) return json({ run: r.run, report: r.report ?? null, sample: r.sample, recorded: false });
  const f = getRecorded(id);
  if (f) return json({ run: f.run, report: f.report ?? null, sample: false, recorded: true, note: f.note ?? null, config: f.config ?? null });
  return err(404, "unknown_run");
});
