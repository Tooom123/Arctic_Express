/**
 * Next.js server start hook (owner: MONEY). Runs once per server process (Node runtime only):
 * resume interrupted runs and re-attach their billing, and close autopilot sessions that died with the old process.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NEXT_PHASE === "phase-production-build") return;
  const g = globalThis as unknown as { __hindsightBooted?: boolean };
  if (g.__hindsightBooted) return;
  g.__hindsightBooted = true;
  try {
    const { failOrphanSessions } = await import("@/agents/autopilot");
    const n = failOrphanSessions();
    const { bootRuns } = await import("@/api/runs");
    const r = await bootRuns();
    if (n || r.resumed.length || r.reattached.length || r.settled.length) {
      console.log(`[boot] runs resumed ${r.resumed.length}, re-attached ${r.reattached.length}, settled ${r.settled.length}; autopilot sessions closed ${n}`);
    }
  } catch (e) {
    console.error("[boot] recovery failed", e);
  }
}
