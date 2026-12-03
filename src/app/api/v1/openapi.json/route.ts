/** GET /api/v1/openapi.json → OpenAPI 3.1 of the public API (MONEY). */
import { openApi } from "@/api/openapi";

export const GET = (req: Request) => Response.json(openApi(new URL(req.url).origin), { headers: { "Access-Control-Allow-Origin": "*" } });
