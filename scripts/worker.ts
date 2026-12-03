/**
 * Worker (owner: track SHOW). Runs INSIDE a boat VM (or anywhere): drives one external run in pull mode
 * (ARCHITECTURE §6.2) against our public API, with the demo agent's tool loop (src/agents/demo/agent.runItem).
 *
 *   npm run worker -- --run <runId> --url <APP_URL> --key <hs_…>
 *   npm run worker -- --run <runId> --url <APP_URL> --key-stdin      # key on stdin (kept out of command history)
 *   options: --config <version of src/agents/demo/configs/v<N>.json, default 1>  --no-llm
 *
 * Loop: next-step → runItem for every item in parallel (tools = POST /runs/:id/tools/:tool) → end-step, until done.
 * LLM calls go from the VM straight to Verda (VERDA_BASE_URL). The VM's outbound policy only allows APP_URL and
 * VERDA_BASE_URL: the agent cannot reach today's web.
 * No LLM key (or --no-llm): each item makes one real search through the API and submits `flat` with a rationale
 * saying so — the pull-mode run is real, the decisions are labeled, nothing is invented.
 * Last stdout line: `WORKER_RESULT {json}` (read by src/exec/boat.ts and scripts/boat-bench.ts).
 */
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import type { AgentConfig, Item } from "@/contracts/types";
import { config } from "@/lib/config";
import { PullClient, httpSandbox } from "@/exec/http-sandbox";

const argv = process.argv.slice(2);
const arg = (k: string) => {
  const i = argv.indexOf(`--${k}`);
  return i >= 0 ? argv[i + 1] : undefined;
};
const has = (k: string) => argv.includes(`--${k}`);
const log = (...a: unknown[]) => console.log(`[worker ${new Date().toISOString().slice(11, 19)}]`, ...a);

async function readStdin(): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const c of process.stdin) chunks.push(c as Buffer);
  return Buffer.concat(chunks).toString("utf8").trim();
}

function loadConfig(v: string): AgentConfig {
  const p = resolve(process.cwd(), `src/agents/demo/configs/v${v}.json`);
  if (!existsSync(p)) throw new Error(`no config ${p}`);
  return JSON.parse(readFileSync(p, "utf8")) as AgentConfig;
}

async function main() {
  if (has("help") || !argv.length) {
    console.log("usage: npm run worker -- --run <runId> --url <APP_URL> (--key <hs_…> | --key-stdin) [--config 1] [--no-llm]");
    return;
  }
  const runId = arg("run");
  const url = arg("url") ?? config.APP_URL;
  const key = has("key-stdin") ? await readStdin() : arg("key");
  if (!runId || !key) throw new Error("--run and --key (or --key-stdin) are required");
  const cfg = loadConfig(arg("config") ?? "1");
  const llm = !has("no-llm") && (config.LLM_PROVIDER === "local" || !!config.VERDA_INFERENCE_API_KEY);
  const client = new PullClient(url, key);
  const sandbox = httpSandbox(client);
  const { runItem } = await import("@/agents/demo/agent");

  log(`run ${runId} on ${url} · agent ${cfg.agentId} v${cfg.version} · ${llm ? `LLM ${config.LLM_PROVIDER} ${cfg.model}` : "no LLM (flat decisions, labeled)"}`);
  const t0 = Date.now();
  const res = { runId, steps: 0, items: 0, submitted: 0, llmCalls: 0, toolCalls: 0, errors: 0, llm, wallMs: 0, stepWallMs: [] as number[] };

  for (;;) {
    const ns = await client.nextStep(runId);
    if ("done" in ns && ns.done) break;
    const step = ns as Exclude<typeof ns, { done: true }>;
    const ts = Date.now();
    const signal = AbortSignal.timeout(Math.max(10_000, config.STEP_TIMEOUT_MS - 5_000));
    const ctx = { runId, simDate: step.simDate, universe: step.universe.map((i) => i.id), signal };
    const outcomes = await Promise.all(
      step.universe.map(async (it) => {
        const item = it as Item;
        if (!llm) {
          try {
            await sandbox.search(ctx, `${item.label} news`, 3);
            res.toolCalls++;
            await sandbox.submit(ctx, { itemId: item.id, side: "flat", confidence: 0, proofs: [], rationale: "No LLM available in this worker (no Verda key): flat." });
            return true;
          } catch (e) {
            log(`item ${item.id}: ${(e as Error).message}`);
            res.errors++;
            return false;
          }
        }
        const r = await runItem(cfg, item, ctx, sandbox, {
          seen: new Map(),
          onToolCall: () => {},
          onDecision: () => {},
          onToolError: (m) => {
            res.errors++;
            log(`tool error ${item.id}: ${m}`);
          },
        });
        res.llmCalls += r.llmCalls;
        res.toolCalls += r.toolCalls;
        if (r.error) {
          res.errors++;
          log(`item ${item.id}: ${r.error}`);
        }
        return r.submitted;
      }),
    );
    res.items += step.universe.length;
    res.submitted += outcomes.filter(Boolean).length;
    const end = await client.endStep(runId);
    res.steps++;
    res.stepWallMs.push(Date.now() - ts);
    log(`step ${step.stepIndex + 1}/${step.totalSteps} ${step.simDate}: ${outcomes.filter(Boolean).length}/${step.universe.length} decisions in ${Date.now() - ts} ms`);
    if (end.done) break;
  }
  res.wallMs = Date.now() - t0;
  console.log(`WORKER_RESULT ${JSON.stringify(res)}`);
}

main().catch((e) => {
  console.error("[worker] FAILED:", (e as Error).message ?? e);
  console.log(`WORKER_RESULT ${JSON.stringify({ error: String((e as Error).message ?? e) })}`);
  process.exit(1);
});
