/**
 * Keenable client (owner: track TIME). The ONLY place that calls the Keenable API.
 * Must provide: retries on 429 (Retry-After) and 5xx (backoff), KEENABLE_MAX_RPS limit, SQLite cache keyed by
 * (endpoint, params), cost read from `usage`, DEMO_MODE cached/record.
 * Every function takes an optional `apiKey`: an external agent's own key (X-Keenable-Key, see ARCHITECTURE §4.3),
 * never stored or logged. Default = KEENABLE_API_KEY (our demo agent, proof checks, benchmark building only).
 * Ref: docs/context/context.md §7.2. Pitfalls: fetch via POST (GET is deprecated); as_of in RFC 3339 WITH timezone;
 * not_captured is billed; Time Machine returns 403 "time_machine_not_enabled" until enabled for the org.
 */
import type { SandboxPage } from "@/contracts/types";

export interface KeenableUsage {
  credits: number;
  usd: number;
}

export interface SearchParams {
  query: string;
  maxResults?: number; // 1-50 (the sandbox caps the agent at 10)
  acquiredBefore?: string; // fallback mode: pages already captured at D
  acquiredAfter?: string;
  publishedBefore?: string;
  publishedAfter?: string;
  apiKey?: string;
}

/** POST /v1/search. Used in fallback mode and for benchmark building. */
export async function search(_p: SearchParams): Promise<{ results: SandboxPage[]; usage: KeenableUsage }> {
  throw new Error("TODO(TIME): POST /v1/search");
}

/** POST /v1/fetch (≤ 20 urls). Live web: NEVER exposed to an agent under test (it would leak the future). */
export async function fetchLive(
  _urls: string[],
  _opts?: { prompt?: string; apiKey?: string },
): Promise<{ pages: SandboxPage[]; usage: KeenableUsage }> {
  throw new Error("TODO(TIME): POST /v1/fetch");
}

/** Time Machine search: POST /v1/time-machine/search { query, as_of, max_results } (tested). */
export async function timeMachineSearch(
  _query: string,
  _asOf: string,
  _opts?: { maxResults?: number; apiKey?: string },
): Promise<{ results: SandboxPage[]; usage: KeenableUsage }> {
  throw new Error("TODO(TIME): POST /v1/time-machine/search");
}

/** Time Machine fetch: POST /v1/time-machine/fetch { urls, as_of } (tested). status "not_captured" = no capture before asOf. */
export async function timeMachineFetch(
  _urls: string[],
  _asOf: string,
  _opts?: { apiKey?: string },
): Promise<{ results: { url: string; status: "ok" | "not_captured"; page?: SandboxPage }[]; usage: KeenableUsage }> {
  throw new Error("TODO(TIME): POST /v1/time-machine/fetch");
}

/** Time Machine versions of a URL (free). */
export async function timeMachineVersions(_url: string, _from?: string): Promise<{ versions: string[] }> {
  throw new Error("TODO(TIME): POST /v1/time-machine/versions");
}
