/**
 * Public leaderboard (owner: track HARNESS). GET /api/v1/arena/leaderboard?benchmarkId=markets&kind=dev
 * → { rows: LeaderboardRow[] }: best run per agent config on a benchmark and period, ranked by score (same formula
 * for everyone, ARCHITECTURE §7.2), from recorded runs (data/demo/runs) and finished runs. No auth: scores are public.
 */
import { leaderboard } from "@/bench/arena";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const u = new URL(req.url);
  const benchmarkId = u.searchParams.get("benchmarkId") ?? "markets";
  const kind = u.searchParams.get("kind") === "holdout" ? "holdout" : "dev";
  if (!/^[a-z0-9-]+$/.test(benchmarkId)) return Response.json({ error: "invalid_benchmark" }, { status: 400 });
  return Response.json({ benchmarkId, kind, formula: "40 × provenHitRate + 30 × validProofRate + 30 × clamp((provenReturnPct + 20) / 40, 0, 1) − attemptPenalty", rows: leaderboard(benchmarkId, kind) });
}
