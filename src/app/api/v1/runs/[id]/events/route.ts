/**
 * GET /api/v1/runs/:id/events → { events: [{ type, data }] } (MONEY): every event of a FINISHED run, in order
 * (tool calls, decisions, proof checks, equity, status, billing, report). The UI replays it at any speed.
 * Running run → 409 (use the SSE /stream).
 */
import { getRunRecord, runEvents } from "@/api/runs";
import { err, handle, json } from "@/api/http";

export const GET = handle(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const rec = getRunRecord(id);
  if (rec && rec.run.status !== "done" && rec.run.status !== "failed") return err(409, "run_in_progress", "follow /stream");
  const events = runEvents(id);
  return events ? json({ events }) : err(404, "no_events");
});
