/**
 * Client Keenable (owner : M1). Utilisé par M1, M2 et Prospector — personne d'autre n'appelle l'API en direct.
 * Doit fournir : retries 429 (Retry-After) + 5xx backoff, limite KEENABLE_MAX_RPS, cache SQLite
 * par (endpoint, params), coût lu dans `usage`, DEMO_MODE cached/record.
 * Réf : docs/context/context.md §7.2, docs/context/was_price.md (pièges Time Machine).
 * Pièges : Fetch GET déprécié → POST ; as_of en RFC 3339 AVEC fuseau ; not_captured est facturé ;
 * Time Machine 403 "Feature not enabled" si non activé pour l'org.
 */
import type { Page } from "@/contracts/types";

export interface SearchParams {
  query: string;
  mode?: "pro" | "realtime";
  publishedAfter?: string;
  publishedBefore?: string;
  queryTime?: string;
  maxResults?: number; // 1-50
  site?: string;
  excludeDomains?: string[];
}

export interface KeenableUsage {
  credits: number;
  usd: number;
}

export async function search(_p: SearchParams): Promise<{ results: Page[]; usage: KeenableUsage }> {
  throw new Error("TODO(M1): POST /v1/search");
}

export async function fetchPages(
  _urls: string[],
  _opts?: { links?: number; maxChars?: number; prompt?: string; live?: boolean },
): Promise<{ pages: (Page & { content: string; links: string[] })[]; usage: KeenableUsage }> {
  throw new Error("TODO(M1): POST /v1/fetch (≤20 urls)");
}

export async function timeMachineFetch(
  _urls: string[],
  _asOf: string,
): Promise<{ results: { url: string; status: "ok" | "not_captured"; acquiredAt?: string }[]; usage: KeenableUsage }> {
  throw new Error("TODO(M1): POST /v1/time-machine/fetch");
}

export async function timeMachineVersions(_url: string, _from?: string): Promise<{ versions: string[] }> {
  throw new Error("TODO(M1): POST /v1/time-machine/versions (gratuit)");
}

/** SELECT via MCP select.keenable.ai — 0,10 $ / requête réussie, secondes à minutes. */
export async function select(_sql: string): Promise<{ rows: Record<string, unknown>[]; resultSetId: string; usage: KeenableUsage }> {
  throw new Error("TODO(M2): SELECT via MCP");
}
