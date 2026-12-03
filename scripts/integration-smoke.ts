import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { config } from "../src/lib/config";

const base = process.argv[2] ?? "http://localhost:3001";
let token = "";
async function request(path: string, method = "GET", body?: unknown) {
  const res = await fetch(`${base}/api/v1${path}`, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}), "X-Keenable-Key": config.KEENABLE_API_KEY },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(120000),
  });
  return { status: res.status, data: await res.json() };
}
const account = await request("/accounts", "POST", { kind: "agent", label: "integration-smoke" });
assert.equal(account.status, 201, "Account creation");
token = account.data.apiKey;
const initial = (await request("/balance")).data.balance;
const required = await request("/runs", "POST", { benchmarkId: "markets", kind: "dev", agent: { mode: "external", agentId: "integration-smoke" }, idempotencyKey: randomUUID() });
assert.equal(required.status, 402, "Insufficient credits must create checkout");
assert.ok(required.data.checkout_url);
const input = { benchmarkId: "mini", kind: "dev", agent: { mode: "external", agentId: "integration-smoke" }, idempotencyKey: randomUUID() };
const start = await request("/runs", "POST", input);
assert.equal(start.status, 202, "Mini run starts");
const runId = start.data.runId;
const repeated = await request("/runs", "POST", input);
assert.equal(repeated.data.runId, runId, "Start is idempotent");
let stepCount = 0;
let source = "";
for (;;) {
  const step = await request(`/runs/${runId}/next-step`, "POST", {});
  assert.equal(step.status, 200);
  if (step.data.done) break;
  if (stepCount === 0) {
    const searched = await request(`/runs/${runId}/tools/search`, "POST", { query: "Nvidia earnings August 2025", maxResults: 1 });
    assert.equal(searched.status, 200);
    source = searched.data.results[0]?.url;
    assert.ok(source, "Historical result exists");
    const fetched = await request(`/runs/${runId}/tools/fetch`, "POST", { url: source });
    assert.equal(fetched.status, 200);
    assert.ok(fetched.data.content);
    const submitted = await request(`/runs/${runId}/tools/submit_decision`, "POST", {
      itemId: "NVDA", side: "long", confidence: 0.1,
      proofs: [{ url: source, quote: fetched.data.content.slice(0, 120) }], rationale: "",
    });
    assert.equal(submitted.status, 200);
  }
  const ended = await request(`/runs/${runId}/end-step`, "POST", {});
  assert.equal(ended.status, 200, "Step closes and proofs score");
  stepCount++;
}
let report;
for (let attempt = 0; attempt < 30; attempt++) {
  const state = await request(`/runs/${runId}`);
  if (state.data.report?.certificate?.signature) { report = state.data.report; break; }
  await new Promise(resolve => setTimeout(resolve, 500));
}
assert.ok(report, "Settled signed report exists");
assert.equal(report.counters.provenDecisions, 1, "Historical proof accepted through the full API");
const certificate = await request(`/certificates/${runId}`);
assert.equal(certificate.data.valid, true);
const remaining = (await request("/balance")).data.balance;
assert.equal(initial - remaining, report.creditsCharged, "CREEM balance matches final charge");
const stream = await fetch(`${base}/api/v1/runs/${runId}/stream`, { signal: AbortSignal.timeout(15000) });
const events = await stream.text();
assert.ok(events.includes("tool_call") && events.includes("proof_check") && events.includes("report"), "SSE history contains evidence and report");
console.log(JSON.stringify({ runId, stepCount, source, provenDecisions: report.counters.provenDecisions, creditsCharged: report.creditsCharged, remainingCredits: remaining, cost: report.cost, certificateValid: true, checkout402: true, idempotency: true, sseReplay: true, note: "Integration exercise with one scripted decision, not a strategy performance evaluation." }, null, 2));
