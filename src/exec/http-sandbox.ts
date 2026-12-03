/**
 * The demo agent's `Sandbox` over our public HTTP API (owner: track SHOW), for a worker running in a boat VM.
 * Pull mode, ARCHITECTURE §6.2: every tool is POST /api/v1/runs/:id/tools/:tool with Authorization: Bearer hs_…
 * The server records and streams each call (so emitsEvents = true: the worker never emits anything itself) and
 * checks the proofs at end-step (so checkProofs returns no checks here).
 */
import type { SandboxPage } from "@/contracts/types";
import type { FetchOut, Sandbox, SearchOut } from "@/agents/demo/sandbox";
import { ZERO_COST } from "@/agents/demo/sandbox";

export class HindsightHttpError extends Error {
  constructor(
    public status: number,
    public body: unknown,
  ) {
    super(`HTTP ${status}: ${JSON.stringify(body).slice(0, 300)}`);
  }
}

export class PullClient {
  constructor(
    public baseUrl: string,
    private apiKey: string,
    private keenableKey?: string,
  ) {}

  async post<T>(path: string, body?: unknown): Promise<T> {
    for (let attempt = 0; ; attempt++) {
      let res: Response;
      try {
        res = await fetch(`${this.baseUrl.replace(/\/$/, "")}/api/v1${path}`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${this.apiKey}`,
            "Content-Type": "application/json",
            "ngrok-skip-browser-warning": "1", // tunnels: never the HTML interstitial
            ...(this.keenableKey ? { "X-Keenable-Key": this.keenableKey } : {}),
          },
          body: JSON.stringify(body ?? {}),
          signal: AbortSignal.timeout(180_000),
        });
      } catch (e) {
        // the request surely never left (DNS): safe to resend, even a submit_decision
        const code = String((e as { cause?: { code?: string } }).cause?.code ?? "");
        if (/ENOTFOUND|EAI_AGAIN|ECONNREFUSED/.test(code) && attempt < 4) {
          await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
          continue;
        }
        throw e;
      }
      const data = await res.json().catch(() => ({}));
      if (res.ok) return data as T;
      // transient: the dev server compiling a route, a tunnel hiccup
      if ((res.status >= 502 || res.status === 500) && attempt < 3) {
        await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
        continue;
      }
      throw new HindsightHttpError(res.status, data);
    }
  }

  nextStep(runId: string) {
    return this.post<
      | { simDate: string; universe: { id: string; label: string; theme?: string }[]; remainingToolCalls: number; stepIndex: number; totalSteps: number; done?: undefined }
      | { done: true; report?: unknown }
    >(`/runs/${runId}/next-step`);
  }
  tool<T = Record<string, unknown>>(runId: string, tool: string, args: Record<string, unknown>) {
    return this.post<T>(`/runs/${runId}/tools/${tool}`, args);
  }
  endStep(runId: string) {
    return this.post<{ ok: true; closedStep: string; done: boolean }>(`/runs/${runId}/end-step`);
  }
}

export function httpSandbox(client: PullClient): Sandbox {
  return {
    name: "time" as Sandbox["name"], // the server side runs track TIME's sandbox; this is a remote view of it
    emitsEvents: true,
    async search(ctx, query, maxResults): Promise<SearchOut> {
      const r = await client.tool<{ results?: SandboxPage[] }>(ctx.runId, "search", { query, maxResults });
      return { pages: r.results ?? [], blockedFuture: 0, cost: ZERO_COST };
    },
    async fetch(ctx, url): Promise<FetchOut> {
      const r = await client.tool<SandboxPage & { error?: string }>(ctx.runId, "fetch", { url });
      if (r.error) return { page: null, blockedFuture: r.error === "not_captured" ? 1 : 0, cost: ZERO_COST };
      return { page: r, blockedFuture: 0, cost: ZERO_COST };
    },
    async submit(ctx, d) {
      const r = await client.tool<{ decisionId: string }>(ctx.runId, "submit_decision", { ...d });
      return { id: r.decisionId };
    },
    async checkProofs() {
      return { checks: [], cost: ZERO_COST }; // server side, at end-step
    },
  };
}
