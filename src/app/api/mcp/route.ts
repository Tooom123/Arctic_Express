/**
 * /api/mcp — Creemable.ai MCP server, streamable HTTP (MONEY, §11). Stateless: POST JSON-RPC, JSON responses.
 * Auth: Authorization: Bearer hs_… (from POST /api/v1/accounts). Optional X-Keenable-Key for external runs.
 */
import { handleMcpRequest } from "@/mcp/server";

export const dynamic = "force-dynamic";

export const POST = (req: Request) => handleMcpRequest(req);
export const GET = () => Response.json({ jsonrpc: "2.0", error: { code: -32000, message: "Method not allowed: stateless server, use POST" }, id: null }, { status: 405 });
export const DELETE = GET;
