import { chat, type ChatParams } from "../lib/llm/client";
import { recordCost } from "../lib/cache/cost";
export async function trackedChat(params: ChatParams) {
  const result = await chat(params);
  recordCost("llmUsd", result.fromCache ? 0 : result.usd);
  return result;
}
