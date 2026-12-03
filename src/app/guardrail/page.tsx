/**
 * Guardrail (owner: SHOW): the time-traveller red team, built to cheat, and what the proof check does to it.
 * The memory line comes from data/demo/memory-probe.json (npm run memory:probe); the run from GET /api/v1/demo/runs.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { GuardrailView, type ProbeModel } from "./GuardrailView";

export const metadata = { title: "Cheat detection — Creemable.ai" };
export const dynamic = "force-dynamic";

async function probeModels(): Promise<ProbeModel[]> {
  try {
    const raw = JSON.parse(await readFile(path.join(process.cwd(), "data/demo/memory-probe.json"), "utf8")) as {
      models?: Record<string, { leaks: number; n: number }>;
    };
    return Object.entries(raw.models ?? {})
      .map(([model, m]) => ({ model, leaks: m.leaks, n: m.n }))
      .filter((m) => m.n > 0)
      .sort((a, b) => b.leaks / b.n - a.leaks / a.n);
  } catch {
    return [];
  }
}

export default async function GuardrailPage() {
  return <GuardrailView probe={await probeModels()} />;
}
