/** GET /api/v1/benchmarks → Benchmark[] without holdout dates or outcomes (owner: track MONEY, data from track HARNESS). */
export async function GET(): Promise<Response> {
  return Response.json({ error: "not_implemented" }, { status: 501 });
}
