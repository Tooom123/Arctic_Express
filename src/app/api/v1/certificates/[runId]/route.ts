/** GET /api/v1/certificates/:runId → { valid, summary, certificate } — public verification (MONEY, §9.4). */
import { verifyCertificate } from "@/billing/certificate";
import { err, handle, json } from "@/api/http";

export const GET = handle(async (_req: Request, ctx: { params: Promise<{ runId: string }> }) => {
  const { runId } = await ctx.params;
  const v = verifyCertificate(runId);
  if (!v.summary) return err(404, "no_certificate");
  return json(v);
});
