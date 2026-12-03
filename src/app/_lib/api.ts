/**
 * Client-side helpers for the public API (owner: SHOW). Contract: ARCHITECTURE §11.
 * Every call resolves to { ok:false } on 4xx/5xx/network error so screens can fall back to sample data.
 */
import type { AutopilotSession, Benchmark, Report, Run } from "@/contracts/types";

export type ApiResult<T> = { ok: true; data: T; status: number; error?: undefined } | { ok: false; status: number; error?: string; body?: unknown };

export const API_KEY_STORAGE = "hindsight_api_key";

export function getApiKey(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(API_KEY_STORAGE);
  } catch {
    return null;
  }
}

export function setApiKey(key: string | null): void {
  if (typeof window === "undefined") return;
  if (key && key.trim()) window.localStorage.setItem(API_KEY_STORAGE, key.trim());
  else window.localStorage.removeItem(API_KEY_STORAGE);
}

function authHeaders(): Record<string, string> {
  const key = getApiKey();
  return key ? { Authorization: `Bearer ${key}` } : {};
}

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<ApiResult<T>> {
  try {
    const res = await fetch(path, {
      ...init,
      headers: { "Content-Type": "application/json", ...authHeaders(), ...((init.headers as Record<string, string>) ?? {}) },
      cache: "no-store",
    });
    const text = await res.text();
    let body: unknown = undefined;
    try {
      body = text ? JSON.parse(text) : undefined;
    } catch {
      body = text;
    }
    if (!res.ok) {
      const err =
        body && typeof body === "object" && "error" in body ? String((body as { error: unknown }).error) : undefined;
      return { ok: false, status: res.status, error: err, body };
    }
    return { ok: true, data: body as T, status: res.status };
  } catch (e) {
    return { ok: false, status: 0, error: e instanceof Error ? e.message : "network_error" };
  }
}

// ---------- Endpoints ----------

export const getBenchmarks = () => apiFetch<Benchmark[]>("/api/v1/benchmarks");

export const getRun = (id: string) =>
  apiFetch<{ run: Run; report?: Report | null; sample?: boolean }>(`/api/v1/runs/${encodeURIComponent(id)}`);

/** Every event of a finished run (live log saved at the end, or a recorded run). */
export const getRunEvents = (id: string) =>
  apiFetch<{ events: { type: string; data: unknown }[] }>(`/api/v1/runs/${encodeURIComponent(id)}/events`);

export interface RecordedSummary {
  runId: string;
  benchmarkId: string;
  kind: string;
  agentId: string;
  agentLabel: string;
  configVersion?: number;
  model?: string;
  llm: boolean;
  rawReturnPct?: number;
  provenReturnPct?: number;
  marketReturnPct?: number;
  score?: number;
  cheated?: number;
  decisions?: number;
  toolCalls?: number;
  wallMs?: number;
  costUsd?: number;
  recordedAt: string;
}
/** Runs recorded by the harness (real numbers) and the featured one (/runs/demo). */
export const getDemoRuns = () => apiFetch<{ featured: string | null; runs: RecordedSummary[] }>("/api/v1/demo/runs");

export const runStreamUrl = (id: string) => `/api/v1/runs/${encodeURIComponent(id)}/stream`;

/** Accepts `{ session }` (current MONEY route) or a bare AutopilotSession. */
export async function getAutopilot(id: string): Promise<ApiResult<AutopilotSession>> {
  const r = await apiFetch<AutopilotSession | { session: AutopilotSession }>(`/api/v1/autopilot/${encodeURIComponent(id)}`);
  if (!r.ok) return r;
  const s = r.data && "session" in r.data ? r.data.session : (r.data as AutopilotSession);
  return { ok: true, data: s, status: r.status };
}

export const autopilotStreamUrl = (id: string) => `/api/v1/autopilot/${encodeURIComponent(id)}/stream`;

export interface Balance {
  balance: number;
  dailySpent: number;
  dailyCap: number;
}
export const getBalance = () => apiFetch<Balance>("/api/v1/balance");

export interface WalletEntry {
  side: string; // "credit" | "debit"
  amount: number;
  created_at: string;
  description?: string;
}
export async function getWalletEntries(): Promise<ApiResult<WalletEntry[]>> {
  const r = await apiFetch<WalletEntry[] | { entries: WalletEntry[] }>("/api/v1/wallet/entries");
  if (!r.ok) return r;
  const list = Array.isArray(r.data) ? r.data : (r.data?.entries ?? []);
  return { ok: true, data: list, status: r.status };
}

export type PackId = "credits_100" | "credits_1000" | "fund_monthly";
/** Sends the page's origin so CREEM returns the buyer to the origin where their key is stored (localhost vs tunnel). */
export const createCheckout = (pack: PackId) =>
  apiFetch<{ checkout_url: string }>("/api/v1/checkout", {
    method: "POST",
    body: JSON.stringify({ pack, returnUrl: typeof window === "undefined" ? undefined : `${window.location.origin}/wallet?checkout=success` }),
  });

export const verifyCertificateUrl = (runId: string) => `/api/v1/certificates/${encodeURIComponent(runId)}`;

// ---------- Launching runs and autopilot sessions from the UI ----------

export const AGENT_ID_STORAGE = "hindsight_agent_id";

export function getAgentId(): string {
  if (typeof window === "undefined") return "demo";
  try {
    return window.localStorage.getItem(AGENT_ID_STORAGE) || "demo";
  } catch {
    return "demo";
  }
}

export function setAgentId(id: string | null): void {
  if (typeof window === "undefined") return;
  if (id && id.trim()) window.localStorage.setItem(AGENT_ID_STORAGE, id.trim());
  else window.localStorage.removeItem(AGENT_ID_STORAGE);
}

function newKey(prefix: string): string {
  const r =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return `${prefix}-${r}`;
}

/** POST /api/v1/runs → 202 { runId } | 402 PaymentRequired (body has checkout_url). */
export const startRun = (benchmarkId: string, kind: "dev" | "holdout" = "dev") =>
  apiFetch<{ runId: string; reserved?: number }>("/api/v1/runs", {
    method: "POST",
    body: JSON.stringify({
      benchmarkId,
      kind,
      agent: { mode: "hosted", agentId: getAgentId() },
      idempotencyKey: newKey("ui"),
    }),
  });

/** POST /api/v1/autopilot → 202 { session } (or { sessionId }). */
export async function startAutopilot(
  benchmarkId: string,
  opts: { maxIterations?: number; parallelBranches?: number } = {},
): Promise<ApiResult<{ id: string }>> {
  const r = await apiFetch<{ session?: AutopilotSession; sessionId?: string }>("/api/v1/autopilot", {
    method: "POST",
    body: JSON.stringify({ agentId: getAgentId(), benchmarkId, ...opts }),
  });
  if (!r.ok) return r;
  const id = r.data?.session?.id ?? r.data?.sessionId;
  return id ? { ok: true, data: { id }, status: r.status } : { ok: false, status: r.status, error: "no_session_id" };
}

/** Extracts the checkout_url of a 402 body, if any. */
export function checkoutUrlOf(body: unknown): string | null {
  return body && typeof body === "object" && "checkout_url" in body
    ? String((body as { checkout_url: unknown }).checkout_url)
    : null;
}
