/**
 * POST /api/v1/runs  RunRequest → 202 { runId } | 402 PaymentRequired | 409 | 429  (owner: track MONEY)
 * Auth (billing/accounts) → reserve credits (billing/credits) → orchestrator.createRun + executeRun in background.
 * Other routes: ARCHITECTURE §11.
 */
export async function POST(_req: Request): Promise<Response> {
  return Response.json({ error: "not_implemented" }, { status: 501 });
}
