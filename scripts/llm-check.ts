/**
 * Live check of the Verda Inference models (track HARNESS): plain chat, tool calling and JSON mode on each model,
 * with latency and exact cost. Writes data/demo/llm-check.json (the numbers quoted in docs/VERDA.md).
 *   npm run llm:check [-- --models deepseek-4-1-flash-1017,glm-5-4,kimi-k3-1-pro --n 3]
 */
import { parseArgs } from "node:util";
import { mkdirSync, writeFileSync } from "node:fs";
import { chat, chatJson } from "../src/lib/llm/client";
import { TOOLS } from "../src/agents/demo/agent";
import { config } from "../src/lib/config";

const { values: a } = parseArgs({ options: { models: { type: "string" }, n: { type: "string", default: "3" } } });
const models = a.models ? a.models.split(",") : ["deepseek-4-1-flash-1017", "glm-5-4", "kimi-k3-1-pro"];

async function one(model: string) {
  const out: Record<string, unknown> = { model };
  const lat: number[] = [];
  let usd = 0;
  try {
    for (let i = 0; i < Number(a.n); i++) {
      const r = await chat({ model, messages: [{ role: "user", content: "Reply with the single word: ready" }], maxTokens: 20, retries: 1 });
      lat.push(r.latencyMs ?? 0);
      usd += r.usd;
      out.reply = r.message.content.slice(0, 40);
    }
    const t = await chat({
      model,
      messages: [
        { role: "system", content: "Simulated date: 2025-09-02. Use the tools." },
        { role: "user", content: "Search the web for Nvidia news of September 2025." },
      ],
      tools: TOOLS,
      maxTokens: 300,
      retries: 1,
    });
    usd += t.usd;
    out.toolCall = t.message.tool_calls?.[0]?.function ?? `none (content: ${t.message.content.slice(0, 80)})`;
    out.toolLatencyMs = t.latencyMs;
    const j = await chatJson<{ ok: boolean }>({ model, messages: [{ role: "user", content: 'Return the JSON object {"ok": true} and nothing else.' }], maxTokens: 50, retries: 1 });
    usd += j.result.usd;
    out.json = j.data;
    out.jsonLatencyMs = j.result.latencyMs;
  } catch (e) {
    out.error = (e as Error).message.slice(0, 300);
  }
  lat.sort((x, y) => x - y);
  out.chatLatencyMs = lat;
  out.chatLatencyMedianMs = lat.length ? lat[Math.floor(lat.length / 2)] : null;
  out.usd = Math.round(usd * 1e6) / 1e6;
  return out;
}

async function main() {
  console.log(`[llm:check] provider ${config.LLM_PROVIDER} ${config.LLM_PROVIDER === "verda" ? config.VERDA_BASE_URL : config.LLM_LOCAL_BASE_URL}`);
  const rows = await Promise.all(models.map(one));
  for (const r of rows) console.log(JSON.stringify(r));
  mkdirSync("data/demo", { recursive: true });
  writeFileSync("data/demo/llm-check.json", JSON.stringify({ at: new Date().toISOString(), provider: config.LLM_PROVIDER, rows }, null, 1));
  if (rows.some((r) => r.error)) process.exitCode = 1;
}
main();
