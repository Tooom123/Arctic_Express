/**
 * CLI (track MONEY): the self-improvement loop, through the public API, paid with credits like any customer.
 *
 *   npm run autopilot -- --benchmark <id> [--iterations 4] [--credits 300] [--branches 1] [--url http://localhost:3000]
 *
 * Uses HINDSIGHT_API_KEY if set and its agent (--agent), otherwise creates a fresh agent account (welcome credits).
 * Prints each iteration as it arrives (SSE), then the hidden-period result of v1 vs the best version.
 */
import type { AutopilotIteration, AutopilotSession } from "@/contracts/types";

const args = process.argv.slice(2);
const opt = (name: string, def?: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : def;
};

const base = (opt("url") ?? process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
const api = async <T>(method: string, path: string, key?: string, body?: unknown): Promise<T> => {
  const res = await fetch(`${base}/api/v1${path}`, {
    method,
    headers: { "Content-Type": "application/json", ...(key ? { Authorization: `Bearer ${key}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${method} ${path} → ${res.status} ${JSON.stringify(data)}`);
  return data as T;
};

async function main() {
  let key = process.env.HINDSIGHT_API_KEY;
  let agentId = opt("agent");
  if (!key || !agentId) {
    const acc = await api<{ accountId: string; apiKey: string; agentId: string; balance: number }>("POST", "/accounts", undefined, {
      kind: "agent",
      label: "autopilot-cli",
    });
    key = acc.apiKey;
    agentId = acc.agentId;
    console.log(`new agent account ${acc.accountId} · agent ${agentId} · ${acc.balance} credits`);
  }
  const benchmarks = await api<{ id: string; status?: string }[]>("GET", "/benchmarks");
  const benchmarkId = opt("benchmark") ?? benchmarks.find((b) => b.status === "live")?.id;
  if (!benchmarkId) throw new Error("no benchmark available");

  const { session } = await api<{ session: AutopilotSession }>("POST", "/autopilot", key, {
    agentId,
    benchmarkId,
    maxIterations: Number(opt("iterations", "4")),
    maxCredits: Number(opt("credits", "300")),
    parallelBranches: Number(opt("branches", "1")),
  });
  console.log(`autopilot ${session.id} on ${benchmarkId} — max ${session.maxIterations} iterations, ${session.maxCredits} credits\n`);

  // Follow the SSE stream.
  const res = await fetch(`${base}/api/v1/autopilot/${session.id}/stream`);
  if (!res.body) throw new Error("no stream");
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  let final: AutopilotSession | null = null;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let idx;
    while ((idx = buf.indexOf("\n\n")) >= 0) {
      const chunk = buf.slice(0, idx);
      buf = buf.slice(idx + 2);
      const ev = /^event: (.+)$/m.exec(chunk)?.[1];
      const raw = /^data: (.+)$/m.exec(chunk)?.[1];
      if (!ev || !raw) continue;
      const d = JSON.parse(raw).data;
      if (ev === "iteration") {
        const it = d as AutopilotIteration;
        console.log(
          `v${it.configVersion}  score ${it.devScore.toFixed(1).padStart(6)}  proven ${it.provenReturnPct.toFixed(2).padStart(7)}%  ${String(it.creditsSpent).padStart(4)} cr  ${it.runId}${it.appliedRecommendation ? `  ← ${it.appliedRecommendation}` : ""}`,
        );
      } else if (ev === "status") {
        console.log(`· ${d.status}${d.message ? ` — ${d.message}` : ""}`);
      } else if (ev === "session") {
        final = d as AutopilotSession;
      }
    }
  }
  if (final) {
    const spent = final.iterations.reduce((n, it) => n + it.creditsSpent, 0);
    const h = (r?: { score: number; provenReturnPct: number }) => (r ? `score ${r.score.toFixed(1)}, proven ${r.provenReturnPct.toFixed(2)}%` : "not run");
    console.log(`\nhidden period  v1: ${h(final.baselineHoldout)}  ·  best: ${h(final.finalHoldout)}`);
    console.log(`status ${final.status} · ${final.iterations.length} paid dev runs · ${spent} credits`);
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
