/** GET /api/v1/emerging?sector=ai&limit=10 → EmergingCandidate[] (M2), payant pour les agents. */
export async function GET(_req: Request): Promise<Response> {
  return Response.json({ error: "not_implemented" }, { status: 501 });
}
