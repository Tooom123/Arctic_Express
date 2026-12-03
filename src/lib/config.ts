/**
 * The only entry point for environment variables.
 * Every variable read here MUST exist in .env.example (team rule).
 */
import { z } from "zod";

const bool = z.enum(["true", "false"]).default("false").transform((v) => v === "true");
const int = (d: number) => z.coerce.number().int().default(d);

const schema = z.object({
  APP_URL: z.string().default("http://localhost:3000"),
  DEMO_MODE: z.enum(["live", "cached", "record"]).default("live"),
  DATABASE_PATH: z.string().default("./data/hindsight.sqlite"),
  LOG_LEVEL: z.string().default("info"),
  RUN_SIGNING_SECRET: z.string().default(""),

  KEENABLE_API_KEY: z.string().default(""),
  KEENABLE_BASE_URL: z.string().default("https://api.keenable.ai"),
  KEENABLE_APP_TITLE: z.string().default("creemable"),
  KEENABLE_TIME_MACHINE_ENABLED: bool,
  KEENABLE_MAX_RPS: int(8),

  CREEM_BASE_URL: z.string().default("https://test-api.creem.io"),
  CREEM_API_KEY: z.string().default(""),
  CREEM_STORE_ID: z.string().default(""),
  CREEM_CLAIM_URL: z.string().default(""),
  CREEM_WEBHOOK_SECRET: z.string().default(""),
  CREEM_USER_AGENT: z.string().default("hindsight/0.1 (hackathon agent)"),
  CREEM_PRODUCT_ID_CREDITS_100: z.string().default(""),
  CREEM_PRODUCT_ID_CREDITS_1000: z.string().default(""),
  CREEM_PRODUCT_ID_FUND_MONTHLY: z.string().default(""),
  CREEM_CREDITS_UNIT_LABEL: z.string().default("credits"),
  WELCOME_CREDITS: int(30),
  DAILY_SPEND_CAP_CREDITS: int(500),

  VERDA_INFERENCE_API_KEY: z.string().default(""),
  VERDA_BASE_URL: z.string().default("https://inference.verda.com/v1"),
  LLM_MODEL_FAST: z.string().default("deepseek-4-1-flash-1017"),
  LLM_MODEL_MAIN: z.string().default("kimi-k3-1-pro"),
  VERDA_CLIENT_ID: z.string().default(""),
  // HARNESS: LLM client tuning and offline provider (Ollama / any OpenAI-compatible local server, pipeline tests only)
  LLM_PROVIDER: z.enum(["verda", "local"]).default("verda"),
  LLM_TIMEOUT_MS: int(60000),
  LLM_MAX_CONCURRENCY: int(32),
  // Verda Inference allows 100 requests / minute per tenant (x-ratelimit-limit-requests); stay just under it
  LLM_MAX_RPM: int(90),
  // default sampling temperature of agent calls (judges use 0); the improvement loop runs at 0
  LLM_TEMPERATURE: z.coerce.number().min(0).max(2).default(0.2),
  LLM_LOCAL_BASE_URL: z.string().default("http://localhost:11434/v1"),
  LLM_LOCAL_MODEL: z.string().default("qwen3:4b"),
  // HARNESS: orchestrator
  STEP_TIMEOUT_MS: int(120000),
  ITEM_CONCURRENCY: int(10),
  STEP_PARALLELISM: int(4),
  SANDBOX: z.enum(["auto", "time", "keenable", "fake"]).default("auto"),
  HARNESS_RUNS_DIR: z.string().default("./data/runs"),
  // RESEARCH: extra benchmark folder loaded next to data/benchmarks by research scripts only (never set in the app)
  BENCHMARKS_EXTRA_DIR: z.string().default(""),
  VERDA_CLIENT_SECRET: z.string().default(""),

  AUTOPILOT_MAX_ITERATIONS: int(4),
  AUTOPILOT_MAX_CREDITS: int(300),

  EXECUTOR: z.enum(["local", "boat"]).default("local"),
  BOAT_API_KEY: z.string().default(""),
  BOAT_BASE_URL: z.string().default("https://boat.dev/api/v1"),
  BOAT_BASE_SNAPSHOT_ID: z.string().default(""),
  BOAT_MAX_PARALLEL_VMS: int(4),
  WORKER_TOKEN_SECRET: z.string().default(""),

  ANTHROPIC_API_KEY: z.string().default(""),
});

export type Config = z.infer<typeof schema>;
export const config: Config = schema.parse(process.env);

/** Guardrail: never live CREEM without an explicit team decision. */
if (config.CREEM_BASE_URL.includes("api.creem.io") && !config.CREEM_BASE_URL.includes("test-api")) {
  console.warn("[config] CREEM is LIVE — explicit team decision required (see docs/ARCHITECTURE.md)");
}
