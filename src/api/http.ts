/** Small helpers for the API routes (owner: MONEY): JSON errors, auth, body parsing. */
import type { Account } from "@/contracts/types";
import { authenticate } from "@/billing/accounts";

export const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });

export const err = (status: number, error: string, detail?: unknown) => json(detail === undefined ? { error } : { error, detail }, status);

export async function requireAccount(req: Request): Promise<Account | Response> {
  const a = await authenticate(req.headers.get("authorization"));
  return a ?? err(401, "unauthorized", "Send Authorization: Bearer hs_… (create one with POST /api/v1/accounts)");
}

export async function body<T = Record<string, unknown>>(req: Request): Promise<T | null> {
  try {
    return (await req.json()) as T;
  } catch {
    return null;
  }
}

/** Wraps a handler: unexpected errors become a JSON 500 instead of an HTML page. */
export function handle<A extends unknown[]>(fn: (...a: A) => Promise<Response>) {
  return async (...a: A): Promise<Response> => {
    try {
      return await fn(...a);
    } catch (e) {
      console.error("[api]", e);
      return err(500, "internal_error", (e as Error).message);
    }
  };
}
