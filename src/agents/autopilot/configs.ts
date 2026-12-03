/**
 * Hosted agent configurations, versioned (owner: MONEY). ARCHITECTURE §10, §11 (GET/POST /api/v1/agents/:id/config).
 * update_config only accepts the declared parameters of AgentConfigPatch, within bounds (zod). Never code.
 * HARNESS: the demo agent / orchestrator reads a hosted config with getConfig(agentId, version?).
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import type { AgentConfig, AgentConfigPatch } from "@/contracts/types";
import { billingDb, nowIso } from "@/billing/store";

export const MODELS = ["deepseek-4-1-flash-1017", "glm-5-4", "kimi-k3-1-pro"] as const;

const domain = z.string().trim().min(3).max(100).regex(/^[a-z0-9.-]+\.[a-z]{2,}$/i, "a bare domain like reuters.com");

export const patchSchema = z
  .object({
    model: z.enum(MODELS),
    systemPrompt: z.string().trim().min(20).max(4000),
    preferDomains: z.array(domain).max(20),
    avoidDomains: z.array(domain).max(20),
    maxToolCallsPerStep: z.number().int().min(1).max(12),
    requireProof: z.boolean(),
    minConfidence: z.number().min(0).max(1),
  })
  .partial()
  .strict();

function ensureTable() {
  const db = billingDb();
  db.transaction(() => {
    const columns = db.prepare("PRAGMA table_info(agent_configs)").all() as { name: string }[];
    if (columns.some(c => c.name === "payload") && !columns.some(c => c.name === "agent_id")) {
      db.exec("ALTER TABLE agent_configs RENAME TO time_legacy_agent_configs");
    }
  db.exec(`CREATE TABLE IF NOT EXISTS agent_configs (
    agent_id TEXT NOT NULL,
    version INTEGER NOT NULL,
    account_id TEXT,
    config TEXT NOT NULL,
    patch TEXT,
    reason TEXT,
    created_at TEXT NOT NULL,
    PRIMARY KEY (agent_id, version)
  )`);
  })();
  return db;
}

const CONFIG_DIR = () => path.join(process.cwd(), "src/agents/demo/configs");

function readConfigFile(name: string): AgentConfig | null {
  const file = path.join(CONFIG_DIR(), `${name}.json`);
  return fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, "utf8")) as AgentConfig) : null;
}

/**
 * Shared read-only agents (owner = null), seeded from src/agents/demo/configs: "demo" = v1.json, v2.json, …
 * (version N = vN.json); "baseline" = baseline.json (keyword agent without LLM, routed by the orchestrator).
 * Anyone can run or fork them; nobody can patch them. Without a version, "demo" means v1 (the naive agent of the
 * demo story), like the orchestrator's own default.
 */
export const SHARED_AGENTS = ["demo", "baseline"] as const;
const isShared = (agentId: string) => (SHARED_AGENTS as readonly string[]).includes(agentId);
const seeded = ((globalThis as unknown as { __hindsightSeeded?: Set<string> }).__hindsightSeeded ??= new Set<string>());

function seedShared(agentId: string): void {
  if (seeded.has(agentId)) return;
  seeded.add(agentId);
  const files: { version: number; cfg: AgentConfig | null }[] = [];
  if (agentId === "baseline") files.push({ version: 1, cfg: readConfigFile("baseline") });
  if (agentId === "demo" && fs.existsSync(CONFIG_DIR())) {
    for (const f of fs.readdirSync(CONFIG_DIR())) {
      const v = /^v(\d+)\.json$/.exec(f)?.[1];
      if (v) files.push({ version: Number(v), cfg: readConfigFile(`v${v}`) });
    }
  }
  const ins = ensureTable().prepare(
    `INSERT OR IGNORE INTO agent_configs (agent_id, version, account_id, config, reason, created_at) VALUES (?, ?, NULL, ?, ?, ?)`,
  );
  for (const { version, cfg } of files) if (cfg) ins.run(agentId, version, JSON.stringify({ ...cfg, agentId, version }), "seeded from src/agents/demo/configs", nowIso());
}

/** A new hosted agent starts from the naive baseline (demo v1). */
function seedFromDemo(agentId: string, accountId: string): AgentConfig {
  const base = readConfigFile("v1");
  if (!base) throw new Error("src/agents/demo/configs/v1.json is missing");
  const cfg: AgentConfig = { ...base, agentId, version: 1 };
  ensureTable()
    .prepare(`INSERT INTO agent_configs (agent_id, version, account_id, config, reason, created_at) VALUES (?, 1, ?, ?, ?, ?)`)
    .run(agentId, accountId, JSON.stringify(cfg), "naive baseline (demo v1)", nowIso());
  return cfg;
}

export function getConfig(agentId: string, version?: number): AgentConfig | null {
  const db = ensureTable();
  if (isShared(agentId)) {
    seedShared(agentId);
    if (agentId === "demo" && !version) version = 1;
  }
  const row = (
    version
      ? db.prepare(`SELECT config FROM agent_configs WHERE agent_id = ? AND version = ?`).get(agentId, version)
      : db.prepare(`SELECT config FROM agent_configs WHERE agent_id = ? ORDER BY version DESC LIMIT 1`).get(agentId)
  ) as { config: string } | undefined;
  return row ? (JSON.parse(row.config) as AgentConfig) : null;
}

/** Owner of a hosted agent: an account id, null for a shared agent (demo, baseline), undefined if unknown. */
export function ownerOf(agentId: string): string | null | undefined {
  if (isShared(agentId)) return null;
  const r = ensureTable().prepare(`SELECT account_id FROM agent_configs WHERE agent_id = ? AND version = 1`).get(agentId) as
    | { account_id: string | null }
    | undefined;
  return r ? r.account_id : undefined;
}

/** Creates a hosted agent for an account, starting from the naive baseline (or a copy of another agent's latest config). */
export function createHostedAgent(accountId: string, from?: AgentConfig): AgentConfig {
  // Random suffix: several agents can be created in the same millisecond (arena, parallel autopilot branches).
  const agentId = `agent_${accountId.replace(/^acct_/, "")}_${Date.now().toString(36)}${crypto.randomBytes(3).toString("hex")}`;
  if (!from) return seedFromDemo(agentId, accountId);
  const cfg: AgentConfig = { ...from, agentId, version: 1 };
  ensureTable()
    .prepare(`INSERT INTO agent_configs (agent_id, version, account_id, config, reason, created_at) VALUES (?, 1, ?, ?, ?, ?)`)
    .run(agentId, accountId, JSON.stringify(cfg), `fork of ${from.agentId} v${from.version}`, nowIso());
  return cfg;
}

export type PatchResult = { ok: true; config: AgentConfig } | { ok: false; error: string };

/** Applies a validated patch → new version. Unknown keys or out-of-bounds values are rejected (never executed). */
export function updateConfig(agentId: string, patch: unknown, reason?: string): PatchResult {
  const current = getConfig(agentId);
  if (!current) return { ok: false, error: "unknown_agent" };
  const parsed = patchSchema.safeParse(patch);
  if (!parsed.success) return { ok: false, error: `invalid_patch: ${parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}` };
  const p: AgentConfigPatch = parsed.data;
  if (Object.keys(p).length === 0) return { ok: false, error: "empty_patch" };
  const next: AgentConfig = { ...current, ...p, agentId, version: current.version + 1 };
  ensureTable()
    .prepare(
      `INSERT INTO agent_configs (agent_id, version, account_id, config, patch, reason, created_at) VALUES (?, ?, (SELECT account_id FROM agent_configs WHERE agent_id = ? AND version = 1), ?, ?, ?, ?)`,
    )
    .run(agentId, next.version, agentId, JSON.stringify(next), JSON.stringify(p), reason ?? null, nowIso());
  return { ok: true, config: next };
}

export function listVersions(agentId: string): { version: number; patch: AgentConfigPatch | null; reason: string | null; createdAt: string }[] {
  const rows = ensureTable()
    .prepare(`SELECT version, patch, reason, created_at FROM agent_configs WHERE agent_id = ? ORDER BY version`)
    .all(agentId) as { version: number; patch: string | null; reason: string | null; created_at: string }[];
  return rows.map((r) => ({ version: r.version, patch: r.patch ? JSON.parse(r.patch) : null, reason: r.reason, createdAt: r.created_at }));
}
