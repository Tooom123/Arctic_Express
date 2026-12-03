import { AsyncLocalStorage } from "node:async_hooks";
import type { Cost } from "../../contracts/types";
const scope = new AsyncLocalStorage<Cost>();
export function recordCost(kind: "keenableUsd" | "llmUsd", usd: number) {
  const cost = scope.getStore();
  if (!cost) return;
  cost[kind] += usd;
  cost.totalUsd += usd;
}
export async function measureCost<T>(fn: () => Promise<T>): Promise<{ value: T; cost: Cost }> {
  const cost: Cost = { keenableUsd: 0, llmUsd: 0, totalUsd: 0 };
  try {
    const value = await scope.run(cost, fn);
    return { value, cost };
  } catch (error) {
    const failure = error instanceof Error ? error : new Error(String(error));
    Object.assign(failure, { evaluationCost: cost });
    throw failure;
  }
}
export function costFromError(error: unknown): Cost | undefined {
  return error instanceof Error ? (error as Error & { evaluationCost?: Cost }).evaluationCost : undefined;
}
