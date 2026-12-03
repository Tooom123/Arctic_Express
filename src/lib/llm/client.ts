/**
 * LLM client (owner: track HARNESS). Verda Inference, OpenAI-compatible: POST {VERDA_BASE_URL}/chat/completions
 * with Authorization: Bearer VERDA_INFERENCE_API_KEY. Supports tool calling (used by the demo agent).
 * Always return the cost (tokens × price) for the cost panel.
 * Prices per 1M tokens (input / output): deepseek-4-1-flash-1017 $0.075 / $0.30; glm-5-4 $0.98 / $3.08;
 * kimi-k3-1-pro $2 / $10. Fast tasks (proof judge, entity extraction, hindsight queries) → LLM_MODEL_FAST;
 * recommendations → LLM_MODEL_MAIN.
 */
import type { AgentConfig } from "@/contracts/types";

export type VerdaModel = AgentConfig["model"];

export interface ChatMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string;
  tool_call_id?: string;
  tool_calls?: { id: string; type: "function"; function: { name: string; arguments: string } }[];
}

export interface ToolSpec {
  type: "function";
  function: { name: string; description: string; parameters: Record<string, unknown> };
}

export async function chat(_p: {
  model: VerdaModel;
  messages: ChatMessage[];
  tools?: ToolSpec[];
  json?: boolean;
}): Promise<{ message: ChatMessage; usd: number }> {
  throw new Error("TODO(HARNESS): fetch Verda /chat/completions");
}
