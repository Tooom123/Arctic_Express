/**
 * Minimal boat REST client (owner: track SHOW). https://docs.boat.dev/api/v1.md
 * Bearer BOAT_API_KEY, base BOAT_BASE_URL. Retries 429 / 503 / retryable 502 with Retry-After. Never logs the key.
 * Plain fetch, no SDK: one less dependency, and the same code runs in scripts and in the Next.js server.
 */
import { randomUUID } from "node:crypto";

export interface BoatSandbox {
  id: string;
  name?: string;
  state: string;
  ip?: string | null;
  url?: string | null;
  createdAt?: string;
  [k: string]: unknown;
}

export interface NetworkPolicy {
  mode: "open" | "deny" | "allow";
  allow?: string[];
  inbound?: "open" | "boat-only";
}

export interface ExecResult {
  exitCode: number;
  stdout: string;
  stderr: string;
}

export class BoatError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public body?: unknown,
  ) {
    super(`boat ${status} ${code}: ${message}`);
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const READY = new Set(["ready", "idle", "running"]);

export class BoatClient {
  constructor(
    private apiKey: string,
    private baseUrl = "https://boat.dev/api/v1",
  ) {
    if (!apiKey) throw new Error("BOAT_API_KEY is missing");
  }

  async req<T = Record<string, unknown>>(
    method: string,
    path: string,
    body?: unknown,
    opts: { idempotencyKey?: string; headers?: Record<string, string>; attempts?: number; timeoutMs?: number } = {},
  ): Promise<T> {
    const attempts = opts.attempts ?? 6;
    for (let i = 0; ; i++) {
      let res: Response;
      try {
        res = await fetch(`${this.baseUrl.replace(/\/$/, "")}${path}`, {
          method,
          headers: {
            Authorization: `Bearer ${this.apiKey}`,
            "Content-Type": "application/json",
            ...(opts.idempotencyKey ? { "Idempotency-Key": opts.idempotencyKey } : {}),
            ...(opts.headers ?? {}),
          },
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: AbortSignal.timeout(opts.timeoutMs ?? 120_000),
        });
      } catch (e) {
        // network error (DNS, reset, timeout): GET / DELETE / stop / idempotent create+fork are safe to resend;
        // a command is not (it may have run), so it is retried only when it surely never left (DNS failure)
        const dns = /ENOTFOUND|EAI_AGAIN/.test(String((e as { cause?: { code?: string } }).cause?.code ?? ""));
        const safe = method !== "POST" || !!opts.idempotencyKey || /\/(stop|network)$/.test(path) || dns;
        if (safe && i < attempts - 1) {
          await sleep(1000 * 2 ** i);
          continue;
        }
        throw e;
      }
      const text = await res.text();
      let data: Record<string, unknown> = {};
      try {
        data = text ? JSON.parse(text) : {};
      } catch {
        data = { raw: text.slice(0, 500) };
      }
      if (res.ok) return data as T;
      const code = String((data as { code?: string }).code ?? `http_${res.status}`);
      const details = (data as { error?: { details?: { retryable?: boolean } } }).error?.details;
      const retryable =
        res.status === 429 ||
        res.status === 503 ||
        (res.status === 502 && details?.retryable === true) ||
        (res.status === 409 && (code === "sandbox_starting" || code === "idempotency_in_progress"));
      if (retryable && i < attempts - 1) {
        const ra = Number(res.headers.get("retry-after")) || Number((data as { retryAfterSeconds?: number }).retryAfterSeconds) || 0;
        await sleep(Math.min(30_000, ra > 0 ? ra * 1000 : 1000 * 2 ** i));
        continue;
      }
      throw new BoatError(res.status, code, String((data as { message?: string }).message ?? text.slice(0, 300)), data);
    }
  }

  limits() {
    return this.req<Record<string, unknown>>("GET", "/limits");
  }

  async create(opts: {
    from?: string;
    name?: string;
    type?: "small" | "default" | "large";
    ttlSeconds?: number | null;
    network?: NetworkPolicy;
    env?: Record<string, string>;
    labels?: Record<string, string>;
    noEnv?: boolean;
  }): Promise<BoatSandbox> {
    const r = await this.req<{ sandbox: BoatSandbox }>("POST", "/sandboxes", opts, { idempotencyKey: randomUUID() });
    return r.sandbox;
  }

  async get(id: string): Promise<BoatSandbox> {
    return (await this.req<{ sandbox: BoatSandbox }>("GET", `/sandboxes/${id}`)).sandbox;
  }

  async list(label?: string): Promise<BoatSandbox[]> {
    const q = label ? `?limit=200&label=${encodeURIComponent(label)}` : "?limit=200";
    return (await this.req<{ sandboxes: BoatSandbox[] }>("GET", `/sandboxes${q}`)).sandboxes ?? [];
  }

  /** Polls until ready / idle / running. Throws on error / archived or after timeoutMs. */
  async waitReady(id: string, timeoutMs = 300_000): Promise<BoatSandbox> {
    const t0 = Date.now();
    for (;;) {
      const s = await this.get(id);
      if (READY.has(s.state)) return s;
      if (s.state === "error" || s.state === "archived") throw new BoatError(409, `state_${s.state}`, `sandbox ${id} is ${s.state}`);
      if (Date.now() - t0 > timeoutMs) throw new BoatError(408, "wait_timeout", `sandbox ${id} still ${s.state} after ${timeoutMs} ms`);
      await sleep(1000);
    }
  }

  /** Synchronous command (≤ 600 s). `env` is not saved in boat's command history: use it for secrets. */
  async exec(
    id: string,
    command: string,
    opts: { timeoutSeconds?: number; env?: Record<string, string>; user?: string; cwd?: string } = {},
  ): Promise<ExecResult> {
    const cmd = opts.cwd ? `cd ${opts.cwd} && ${command}` : command;
    const r = await this.req<ExecResult & Record<string, unknown>>(
      "POST",
      `/sandboxes/${id}/commands`,
      { command: cmd, timeoutSeconds: opts.timeoutSeconds ?? 120, ...(opts.env ? { env: opts.env } : {}), ...(opts.user ? { user: opts.user } : {}) },
      { timeoutMs: ((opts.timeoutSeconds ?? 120) + 90) * 1000 },
    );
    return { exitCode: Number(r.exitCode ?? -1), stdout: String(r.stdout ?? ""), stderr: String(r.stderr ?? "") };
  }

  /** Detached command (no time limit). Returns the process id. */
  async execDetached(id: string, command: string, opts: { env?: Record<string, string>; user?: string } = {}): Promise<string> {
    const r = await this.req<{ processId?: string; id?: string }>("POST", `/sandboxes/${id}/commands`, {
      command,
      detached: true,
      ...(opts.env ? { env: opts.env } : {}),
      ...(opts.user ? { user: opts.user } : {}),
    });
    return String(r.processId ?? r.id ?? "");
  }

  commandStatus(id: string, processId: string) {
    return this.req<Record<string, unknown>>("GET", `/sandboxes/${id}/commands/${processId}`);
  }

  setNetwork(id: string, p: NetworkPolicy) {
    return this.req<Record<string, unknown>>("PUT", `/sandboxes/${id}/network`, p);
  }

  getNetwork(id: string) {
    return this.req<Record<string, unknown>>("GET", `/sandboxes/${id}/network`);
  }

  async fork(id: string, opts: { env?: Record<string, string>; labels?: Record<string, string>; ttlSeconds?: number; network?: NetworkPolicy } = {}): Promise<BoatSandbox> {
    const r = await this.req<{ sandbox: BoatSandbox }>("POST", `/sandboxes/${id}/fork`, opts, { idempotencyKey: randomUUID() });
    return r.sandbox;
  }

  stop(id: string) {
    return this.req<Record<string, unknown>>("POST", `/sandboxes/${id}/stop`, {});
  }

  /** Deletes the sandbox and its snapshots (not the saved snapshots made from it). */
  delete(id: string) {
    return this.req<Record<string, unknown>>("DELETE", `/sandboxes/${id}`, undefined, { headers: { "X-Ascii-Confirm-Delete": id } });
  }

  /** Best effort delete, never throws (for finally blocks). */
  async destroy(id: string): Promise<void> {
    try {
      await this.delete(id);
    } catch (e) {
      try {
        await this.stop(id);
      } catch {
        console.error(`[boat] could not delete or stop ${id}: ${(e as Error).message}`);
      }
    }
  }

  saveSnapshot(sandboxId: string, name: string) {
    return this.req<Record<string, unknown>>("POST", "/saved-snapshots", { sandboxId, name });
  }

  async getSavedSnapshot(name: string): Promise<Record<string, unknown> | null> {
    const r = await this.req<{ snapshots?: Record<string, unknown>[] }>("GET", `/saved-snapshots?name=${encodeURIComponent(name)}`);
    return r.snapshots?.[0] ?? null;
  }

  /** Writes a file (≤ 5 MiB decoded) under /home/user or /tmp. */
  writeFile(id: string, path: string, data: Buffer) {
    return this.req<Record<string, unknown>>("PUT", `/sandboxes/${id}/files`, { path, content: data.toString("base64"), encoding: "base64" });
  }

  host(id: string, port: number, isPublic = false) {
    return this.req<{ url?: string }>("POST", `/sandboxes/${id}/host`, { port, public: isPublic });
  }
}

/**
 * Hosts of a list of URLs, for the outbound allow list (no scheme, no port, no path). Local and private hosts are
 * dropped: boat only accepts public entries, and a VM cannot reach the laptop's localhost anyway.
 */
export function hostsOf(...urls: string[]): string[] {
  const out = new Set<string>();
  for (const u of urls) {
    try {
      if (!u) continue;
      const h = new URL(u).hostname;
      if (/^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|0\.0\.0\.0|\[?::1\]?$)/.test(h)) continue;
      out.add(h);
    } catch {
      /* skip invalid */
    }
  }
  return [...out];
}

/** Outbound policy of a worker VM: only our API (APP_URL) and Verda Inference. ARCHITECTURE §16.3. */
export function workerNetworkPolicy(appUrl: string, verdaBaseUrl: string): NetworkPolicy {
  const allow = hostsOf(appUrl, verdaBaseUrl);
  if (!allow.length) throw new Error("no public host to allow: APP_URL must be a public URL (tunnel or deployment) for boat VMs");
  return { mode: "allow", allow };
}
