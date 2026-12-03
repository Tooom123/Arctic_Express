/**
 * HINDSIGHT public API client (owner: MONEY). Used by the autopilot (which pays like any customer) and the CLI.
 * Any agent can copy this: it only speaks HTTP + a Bearer hs_… key.
 */
import type { AgentConfig, AgentConfigPatch, PaymentRequired, Report, Run, RunRequest } from "@/contracts/types";

export class ApiError extends Error {
  constructor(
    public status: number,
    public body: unknown,
  ) {
    super(`HTTP ${status}: ${JSON.stringify(body).slice(0, 300)}`);
  }
}

export class PaymentRequiredError extends ApiError {
  constructor(public payment: PaymentRequired) {
    super(402, payment);
  }
}

export class HindsightClient {
  constructor(
    public baseUrl: string,
    public apiKey: string,
  ) {}

  private async req<T>(method: string, path: string, body?: unknown): Promise<T> {
    const res = await fetch(`${this.baseUrl.replace(/\/$/, "")}/api/v1${path}`, {
      method,
      headers: { Authorization: `Bearer ${this.apiKey}`, "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 402) throw new PaymentRequiredError(data as PaymentRequired);
    if (!res.ok) throw new ApiError(res.status, data);
    return data as T;
  }

  balance() {
    return this.req<{ balance: number; dailySpent: number; dailyCap: number }>("GET", "/balance");
  }
  getConfig(agentId: string, version?: number) {
    return this.req<{ config: AgentConfig }>("GET", `/agents/${agentId}/config${version ? `?version=${version}` : ""}`).then((r) => r.config);
  }
  updateConfig(agentId: string, patch: AgentConfigPatch, reason?: string) {
    return this.req<{ config: AgentConfig }>("POST", `/agents/${agentId}/config`, { ...patch, reason }).then((r) => r.config);
  }
  forkAgent(agentId: string) {
    return this.req<{ config: AgentConfig }>("POST", `/agents/${agentId}/fork`).then((r) => r.config);
  }
  startRun(r: RunRequest) {
    return this.req<{ runId: string; reserved: number; existing: boolean; sample: boolean }>("POST", "/runs", r);
  }
  getRun(runId: string) {
    return this.req<{ run: Run; report: Report | null; sample: boolean }>("GET", `/runs/${runId}`);
  }
  /** Polls until the run is done or failed (the report is signed at that point). */
  async waitRun(runId: string, timeoutMs = 15 * 60_000): Promise<{ run: Run; report: Report | null }> {
    const t0 = Date.now();
    for (;;) {
      const r = await this.getRun(runId);
      if ((r.run.status === "done" && r.report?.certificate?.signature) || r.run.status === "failed") return r;
      if (Date.now() - t0 > timeoutMs) throw new Error(`run ${runId} timed out`);
      await new Promise((res) => setTimeout(res, 1000));
    }
  }
}
