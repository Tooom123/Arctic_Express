/**
 * POST /api/v1/trace  { idea, months? }
 *  → débit 1 crédit (idempotency_key "debit_<traceId>") ; 402 { error, checkout_url } si solde insuffisant
 *  → trace() (M1) puis analyze() (M2) ; SSE des TraceStep si Accept: text/event-stream
 *  → reverse du crédit si l'index est trop pauvre (< 5 pages)
 */
export async function POST(_req: Request): Promise<Response> {
  return Response.json({ error: "not_implemented" }, { status: 501 });
}
