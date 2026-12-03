/** GET /api/v1/autopilot/:id/stream → SSE: session, iteration, status, end (MONEY). */
import { getSession } from "@/agents/autopilot";
import { sseResponse, subscribeAutopilot } from "@/api/events";
import { err } from "@/api/http";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const s = getSession(id);
  if (!s) return err(404, "unknown_session");
  return sseResponse((onEvent, onEnd) => {
    let ended = false;
    const unsub = subscribeAutopilot(id, onEvent, () => {
      ended = true;
      onEnd();
    });
    // Finished before this server started (no live history): replay the final state.
    if (!ended && s.session.status !== "running") {
      setTimeout(() => {
        onEvent({ type: "session", data: s.session });
        onEvent({ type: "status", data: { status: s.session.status } });
        onEnd();
      }, 0);
    }
    return unsub;
  });
}
