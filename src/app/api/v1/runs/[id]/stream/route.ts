/** GET /api/v1/runs/:id/stream → SSE: billing, status, tool_call, decision, proof_check, equity, report, end (MONEY). */
import { getRunRecord } from "@/api/runs";
import { sseResponse, subscribeRun } from "@/api/events";
import { err } from "@/api/http";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const r = getRunRecord(id);
  if (!r) return err(404, "unknown_run");
  // A run finished before this server started: replay its final state.
  return sseResponse((onEvent, onEnd) => {
    let ended = false;
    const unsub = subscribeRun(id, onEvent, () => {
      ended = true;
      onEnd();
    });
    if (!ended && (r.run.status === "done" || r.run.status === "failed")) {
      setTimeout(() => {
        if (r.report) onEvent({ type: "report", data: r.report });
        onEvent({ type: "status", data: { status: r.run.status, currentStep: r.run.currentStep } });
        onEnd();
      }, 0);
    }
    return unsub;
  });
}
