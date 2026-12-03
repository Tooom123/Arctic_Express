import { randomUUID } from "node:crypto";
import { search, fetch, type RunContext } from "../src/sandbox/tools";
import { checkDecision } from "../src/sandbox/proofs";
import { saveEvidence } from "../src/sandbox/store";
import type { Decision } from "../src/contracts/types";
import { config } from "../src/lib/config";

config.KEENABLE_TIME_MACHINE_ENABLED = true;

const ctx: RunContext = {
  runId: "time-smoke-" + randomUUID(),
  simDate: "2025-03-01",
  universe: ["NVDA"],
  remainingToolCalls: 4,
};
const pages = await search(ctx, "Nvidia earnings", 1);
if (!pages.length)
  throw new Error("Historical search returned no usable pages");
const page = await fetch(ctx, pages[0].url);
const quote = (page.content ?? page.snippet).slice(0, 200);
if (!quote.trim()) throw new Error("Historical page has no content");
const decision: Decision = {
  id: randomUUID(),
  runId: ctx.runId,
  simDate: ctx.simDate,
  itemId: "NVDA",
  side: "long",
  confidence: 0.5,
  rationale: "",
  at: new Date().toISOString(),
  proofs: [{ url: page.url, quote }],
};
const valid = (await checkDecision(decision))[0];
const future = {
  ...page,
  url: "https://example.com/time-smoke-future",
  capturedAt: "2026-01-01T00:00:00Z",
};
saveEvidence(ctx.runId, ctx.simDate, future);
const after = (
  await checkDecision({
    ...decision,
    id: randomUUID(),
    proofs: [{ url: future.url, quote }],
  })
)[0];
const invented = (
  await checkDecision({
    ...decision,
    id: randomUUID(),
    proofs: [
      {
        url: "https://example.com/nonexistent-hindsight-" + randomUUID(),
        quote: "invented",
      },
    ],
  })
)[0];
const statuses = [valid.status, after.status, invented.status];
console.log(
  JSON.stringify(
    {
      historicalPage: page.url,
      simDate: ctx.simDate,
      statuses,
      note: "Future-proof rejection uses an intentionally seeded fixture; search and fetch use the configured provider.",
    },
    null,
    2,
  ),
);
if (statuses.join(",") !== "ok,captured_after_d,not_in_index")
  throw new Error("Unexpected smoke results");
