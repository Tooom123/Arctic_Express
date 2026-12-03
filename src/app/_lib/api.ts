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
export const createCheckout = (pack: PackId) =>
  apiFetch<{ checkout_url: string }>("/api/v1/checkout", { method: "POST", body: JSON.stringify({ pack }) });

export const verifyCertificateUrl = (runId: string) => `/api/v1/certificates/${encodeURIComponent(runId)}`;

/** Unwraps an SSE payload: accepts `{type, data}` envelopes or the bare object. */
export function parseSseData(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}
