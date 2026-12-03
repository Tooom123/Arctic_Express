/**
 * MONEY end-to-end (track MONEY "Done when"), over HTTP against a running server:
 *   agent account → 402 with a CREEM checkout → payment → webhook credits the wallet → the run starts →
 *   credits reserved, then settled (unused part refunded) → signed certificate verified.
 *
 *   npm run money:e2e -- [--url http://localhost:3000] [--benchmark markets] [--agent baseline] [--simulate]
 *   (default agent "baseline": the keyword agent without LLM, real Keenable Time Machine searches, cheap and fast)
 *
 * Payment, two ways:
 *   default     open the printed checkout URL, pay with the CREEM test card 4111 1111 1111 1111; CREEM calls the
 *               webhook (needs a public URL to the server) and the script waits for the balance to rise.
 *   --simulate  no tunnel: the script POSTs a checkout.completed webhook signed with CREEM_WEBHOOK_SECRET (the server
 *               must use the same secret), twice, to show it is credited once.
 */
import crypto from "node:crypto";

const args = process.argv.slice(2);
const opt = (n: string, d?: string) => (args.includes(`--${n}`) ? (args[args.indexOf(`--${n}`) + 1] ?? d) : d);
const base = (opt("url") ?? process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
const simulate = args.includes("--simulate");

let key = "";
async function api<T = Record<string, unknown>>(method: string, path: string, body?: unknown): Promise<{ status: number; data: T }> {
  const res = await fetch(`${base}/api/v1${path}`, {
    method,
    headers: { "Content-Type": "application/json", ...(key ? { Authorization: `Bearer ${key}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, data: (await res.json().catch(() => ({}))) as T };
}
const step = (n: number, s: string) => console.log(`\n${n}. ${s}`);
const fail = (s: string): never => {
  console.error(`✗ ${s}`);
  process.exit(1);
};
const balance = async () => (await api<{ balance: number }>("GET", "/balance")).data.balance;

async function main() {
  step(1, "create an agent account");
  const acc = await api<{ accountId: string; apiKey: string; balance: number }>("POST", "/accounts", { kind: "agent", label: "money-e2e" });
  if (acc.status !== 201) fail(`accounts → ${acc.status} ${JSON.stringify(acc.data)}`);
  key = acc.data.apiKey;
  console.log(`  ${acc.data.accountId} · welcome balance ${acc.data.balance} credits`);

  // The costliest live benchmark, so the welcome credits are not enough.
  const list = (await api<{ id: string; status: string }[]>("GET", "/benchmarks")).data.filter((b) => b.status === "live");
  const benchmarkId = opt("benchmark") ?? (list.find((b) => b.id === "markets") ?? list[0])?.id ?? fail("no live benchmark");
  const runReq = { benchmarkId, kind: "dev", agent: { mode: "hosted", agentId: opt("agent", "baseline")! }, idempotencyKey: `e2e_${Date.now()}` };

  step(2, `start a dev run on "${benchmarkId}" → expect 402`);
  const r1 = await api<{ needed: number; balance: number; checkout_url: string; error: string }>("POST", "/runs", runReq);
  if (r1.status !== 402) fail(`expected 402, got ${r1.status} ${JSON.stringify(r1.data)}`);
  console.log(`  402 ${r1.data.error}: needs ${r1.data.needed}, has ${r1.data.balance}`);
  console.log(`  checkout: ${r1.data.checkout_url}`);

  step(3, simulate ? "pay (simulated, signed checkout.completed webhook ×2)" : "pay: open the checkout URL, test card 4111 1111 1111 1111");
  const before = await balance();
  if (simulate) {
    const secret = process.env.CREEM_WEBHOOK_SECRET || fail("--simulate needs CREEM_WEBHOOK_SECRET (same as the server)");
    const checkoutId = r1.data.checkout_url.split("/").pop()!;
    const event = { id: `evt_e2e_${checkoutId}`, eventType: "checkout.completed", created_at: Date.now(), object: { id: checkoutId, object: "checkout", status: "completed" } };
    const raw = JSON.stringify(event);
    for (const attempt of [1, 2]) {
      const res = await fetch(`${base}/api/webhooks/creem`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "creem-signature": crypto.createHmac("sha256", secret).update(raw).digest("hex") },
        body: raw,
      });
      console.log(`  webhook #${attempt} → ${res.status} ${await res.text()}`);
    }
    const bad = await fetch(`${base}/api/webhooks/creem`, { method: "POST", headers: { "creem-signature": "00" }, body: raw });
    console.log(`  forged signature → ${bad.status}`);
  } else {
    process.stdout.write("  waiting for the webhook");
    const t0 = Date.now();
    while ((await balance()) <= before) {
      if (Date.now() - t0 > 15 * 60_000) fail("no payment after 15 min");
      process.stdout.write(".");
      await new Promise((r) => setTimeout(r, 3000));
    }
    console.log();
  }
  const after = await balance();
  console.log(`  balance ${before} → ${after}`);
  if (after <= before) fail("wallet not credited");

  step(4, "same request again (same idempotency key) → 202, credits reserved");
  const r2 = await api<{ runId: string; reserved: number }>("POST", "/runs", runReq);
  if (r2.status !== 202) fail(`expected 202, got ${r2.status} ${JSON.stringify(r2.data)}`);
  console.log(`  ${r2.data.runId} · reserved ${r2.data.reserved} · balance now ${await balance()}`);

  step(5, "follow the run (SSE) until credits are settled");
  const res = await fetch(`${base}/api/v1/runs/${r2.data.runId}/stream`);
  const reader = res.body!.getReader();
  const dec = new TextDecoder();
  let buf = "";
  let counts: Record<string, number> = {};
  outer: for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf("\n\n")) >= 0) {
      const chunk = buf.slice(0, i);
      buf = buf.slice(i + 2);
      const ev = /^event: (.+)$/m.exec(chunk)?.[1];
      if (!ev) continue;
      counts = { ...counts, [ev]: (counts[ev] ?? 0) + 1 };
      const d = JSON.parse(/^data: (.+)$/m.exec(chunk)?.[1] ?? "{}").data;
      if (ev === "billing") console.log(`  billing: ${JSON.stringify(d)}`);
      if (ev === "end") break outer;
    }
  }
  console.log(`  events: ${JSON.stringify(counts)}`);

  step(6, "CREEM ledger + certificate");
  const entries = await api<{ side: string; amount: string; created_at: string; transaction_id: string }[]>("GET", "/wallet/entries?limit=8");
  for (const e of Array.isArray(entries.data) ? entries.data : []) console.log(`  ${e.side.padEnd(7)} ${String(e.amount).padStart(6)}  ${e.created_at}  ${e.transaction_id}`);
  const cert = await api<{ valid: boolean }>("GET", `/certificates/${r2.data.runId}`);
  console.log(`  certificate valid: ${cert.data.valid}`);
  if (!cert.data.valid) fail("certificate not valid");
  console.log(`\n✓ MONEY end-to-end OK · final balance ${await balance()}`);
}

main().catch((e) => fail(e instanceof Error ? e.message : String(e)));
