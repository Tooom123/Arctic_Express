/** GET /api/health → 200. Used by the boat isolation test (ARCHITECTURE §16.5). */
export async function GET(): Promise<Response> {
  return Response.json({ ok: true });
}
