/** GET /api/v1/benchmarks → Benchmark[] without holdout dates or outcomes (owner: M3, data from M2). */
export async function GET(): Promise<Response> {
  return Response.json({ error: "not_implemented" }, { status: 501 });
}
