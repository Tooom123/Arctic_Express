/**
 * The agent pays to improve itself on Trend Sources (track HARNESS, over the public API like any customer):
 *   npm run sources:autopilot -- [--url http://localhost:3000] [--iterations 4] [--credits 120] [--pack credits_100]
 *
 * 1. a new agent account (welcome credits, CREEM test-mode wallet);
 * 2. it buys a credit pack: a real CREEM test-mode checkout; the payment is simulated by a checkout.completed webhook
 *    signed with CREEM_WEBHOOK_SECRET (same as MONEY's `money:e2e --simulate`; no card, no tunnel);
 * 3. the autopilot (src/agents/autopilot) runs on trend-sources-quick: paid dev run → report (diagnosis in source terms,
 *    recommendations = fix families) → update_config with the top untried recommendation → paid dev run again; then the
 *    hidden questions once for v1 and once for the best version;
 * 4. writes data/demo/autopilot/<sessionId>.json: the session, every report, and the balance after each event.
 */
import crypto from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { AutopilotSession, Report } from "@/contracts/types";

const args = process.argv.slice(2);
const opt = (n: string, d?: string) => (args.includes(`--${n}`) ? (args[args.indexOf(`--${n}`) + 1] ?? d) : d);
const base = (opt("url") ?? process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
const benchmarkId = opt("benchmark", "trend-sources-quick")!;
let key = "";

async function api<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${base}/api/v1${path}`, {
    method,
    headers: { "Content-Type": "application/json", ...(key ? { Authorization: `Bearer ${key}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${method} ${path} → ${res.status} ${JSON.stringify(data)}`);
  return data as T;
}
const balance = async () => (await api<{ balance: number }>("GET", "/balance")).balance;
const timeline: { at: string; balance: number; event: string }[] = [];
const mark = async (event: string) => {
  const b = await balance().catch(() => NaN);
  timeline.push({ at: new Date().toISOString(), balance: b, event });
  console.log(`  [balance ${b}] ${event}`);
};

async function main() {
  const acc = await api<{ accountId: string; apiKey: string; agentId: string; balance: number }>("POST", "/accounts", { kind: "agent", label: "sources-autopilot" });
  key = acc.apiKey;
  console.log(`agent account ${acc.accountId} · agent ${acc.agentId}`);
  await mark("account created (welcome credits)");

  const pack = opt("pack", "credits_100")!;
  const co = await api<{ checkout_url: string; credits: number; priceCents: number }>("POST", "/checkout", { pack });
  console.log(`  CREEM test checkout: ${co.checkout_url} (${co.credits} credits, ${co.priceCents} cents)`);
  const secret = process.env.CREEM_WEBHOOK_SECRET;
  if (!secret) throw new Error("CREEM_WEBHOOK_SECRET is required (same as the server)");
  const checkoutId = co.checkout_url.split("/").pop()!;
  const raw = JSON.stringify({ id: `evt_sources_${checkoutId}`, eventType: "checkout.completed", created_at: Date.now(), object: { id: checkoutId, object: "checkout", status: "completed" } });
  const wh = await fetch(`${base}/api/webhooks/creem`, { method: "POST", headers: { "Content-Type": "application/json", "creem-signature": crypto.createHmac("sha256", secret).update(raw).digest("hex") }, body: raw });
  console.log(`  checkout.completed webhook → ${wh.status}`);
  for (let i = 0; i < 20 && (await balance()) <= acc.balance; i++) await new Promise((r) => setTimeout(r, 1500));
  await mark(`bought ${pack} (CREEM test mode)`);

  const { session } = await api<{ session: AutopilotSession }>("POST", "/autopilot", {
    agentId: acc.agentId,
    benchmarkId,
    maxIterations: Number(opt("iterations", "4")),
    maxCredits: Number(opt("credits", "120")),
    parallelBranches: 1,
  });
  console.log(`autopilot ${session.id} on ${benchmarkId}`);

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
      const rawData = /^data: (.+)$/m.exec(chunk)?.[1];
      if (!ev || !rawData) continue;
      const d = JSON.parse(rawData).data;
      if (ev === "iteration") await mark(`v${d.configVersion} dev run ${d.runId}: source score ${d.devScore}, ${d.creditsSpent} credits${d.appliedRecommendation ? ` ← ${d.appliedRecommendation}` : ""}`);
      else if (ev === "status") await mark(`${d.status}${d.message ? `: ${d.message}` : ""}`);
      else if (ev === "session") final = d as AutopilotSession;
    }
  }
  final ??= (await api<{ session: AutopilotSession }>("GET", `/autopilot/${session.id}`)).session;
  const reports: Record<string, Report | null> = {};
  const runIds = [...final.iterations.map((it) => it.runId), final.baselineHoldout?.runId, final.finalHoldout?.runId].filter((x): x is string => !!x);
  for (const id of runIds) reports[id] = (await api<{ report: Report | null }>("GET", `/runs/${id}`).catch(() => ({ report: null }))).report;
  const dir = join(process.cwd(), "data/demo/autopilot");
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `${final.id}.json`);
  writeFileSync(file, JSON.stringify({ benchmarkId, accountId: acc.accountId, agentId: acc.agentId, recordedAt: new Date().toISOString(), session: final, reports, balanceTimeline: timeline }, null, 1) + "\n");
  const h = (r?: Report) => (r ? `score ${r.score}` : "not run");
  console.log(`\n${final.status} · ${final.iterations.map((it) => `v${it.configVersion} ${it.devScore}`).join(" → ")} · hidden: v1 ${h(final.baselineHoldout)}, best ${h(final.finalHoldout)}`);
  console.log(`→ ${file}`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
