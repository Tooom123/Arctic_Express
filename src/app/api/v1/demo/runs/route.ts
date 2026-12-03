/**
 * GET /api/v1/demo/runs → { featured, runs } (MONEY): the runs recorded by the harness (data/demo/runs), real
 * numbers only. `featured` = the dev run with the widest raw − proven gap (what /runs/demo opens).
 */
import { featuredRecorded, listRecorded } from "@/api/recorded";
import { handle, json } from "@/api/http";

export const dynamic = "force-dynamic";

export const GET = handle(async () => {
  const runs = listRecorded();
  return json({ featured: featuredRecorded(runs)?.runId ?? null, runs });
});
