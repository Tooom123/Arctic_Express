/**
 * Seule porte d'entrée des variables d'environnement.
 * Toute variable lue ici DOIT exister dans .env.example (règle d'équipe).
 */
import { z } from "zod";

const bool = z.enum(["true", "false"]).default("false").transform((v) => v === "true");
const int = (d: number) => z.coerce.number().int().default(d);

const schema = z.object({
  APP_URL: z.string().default("http://localhost:3000"),
  DEMO_MODE: z.enum(["live", "cached", "record"]).default("live"),
  DATABASE_PATH: z.string().default("./data/arctic.sqlite"),
  LOG_LEVEL: z.string().default("info"),

  KEENABLE_API_KEY: z.string().default(""),
  KEENABLE_BASE_URL: z.string().default("https://api.keenable.ai"),
  KEENABLE_SELECT_MCP_URL: z.string().default("https://select.keenable.ai/mcp"),
  KEENABLE_APP_TITLE: z.string().default("arctic-express-zero"),
  KEENABLE_TIME_MACHINE_ENABLED: bool,
  KEENABLE_MAX_RPS: int(8),

  CREEM_BASE_URL: z.string().default("https://test-api.creem.io"),
  CREEM_API_KEY: z.string().default(""),
  CREEM_STORE_ID: z.string().default(""),
  CREEM_CLAIM_URL: z.string().default(""),
  CREEM_WEBHOOK_SECRET: z.string().default(""),
  CREEM_USER_AGENT: z.string().default("arctic-express-zero/0.1 (hackathon agent)"),
  CREEM_PRODUCT_ID_TRACE_PACK_10: z.string().default(""),
  CREEM_PRODUCT_ID_RADAR_MONTHLY: z.string().default(""),
  CREEM_PRODUCT_ID_AGENT_PACK: z.string().default(""),
  CREEM_CREDITS_UNIT_LABEL: z.string().default("traces"),

  ANTHROPIC_API_KEY: z.string().default(""),
  LLM_MODEL_MAIN: z.string().default("claude-sonnet-5-5"),
  LLM_MODEL_FAST: z.string().default("claude-haiku-5-5"),

  PROSPECTOR_ENABLED: bool,
  PROSPECTOR_INITIAL_LIFE_CENTS: int(1000),
  PROSPECTOR_EXISTENCE_COST_CENTS: int(1),
  PROSPECTOR_TICK_SECONDS: int(600),
  PROSPECTOR_MAX_SPEND_PER_HOUR_CENTS: int(150),
  PROSPECTOR_PRICE_FLOOR_CENTS: int(190),
  PROSPECTOR_PRICE_CEIL_CENTS: int(990),
  PROSPECTOR_LOCATION: z.string().default("Espoo"),
  PROSPECTOR_KILL_SWITCH: bool,

  BOAT_API_KEY: z.string().default(""),
  VERDA_INFERENCE_API_KEY: z.string().default(""),
  VERDA_CLIENT_ID: z.string().default(""),
  VERDA_CLIENT_SECRET: z.string().default(""),
});

export type Config = z.infer<typeof schema>;
export const config: Config = schema.parse(process.env);

/** Garde-fou : jamais de live CREEM sans décision explicite. */
if (config.CREEM_BASE_URL.includes("api.creem.io") && !config.CREEM_BASE_URL.includes("test-api")) {
  console.warn("[config] CREEM en LIVE — décision d'équipe explicite requise (voir docs/ARCHITECTURE.md)");
}
