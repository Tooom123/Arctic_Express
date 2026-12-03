/**
 * Client LLM Anthropic (owner : partagé). Toujours renvoyer le coût (tokens × tarif) pour le panneau de marge.
 * FAST : variantes d'une idée, classification des communautés. MAIN : synthèse, décisions de Prospector.
 */
export async function complete(_p: {
  model: "main" | "fast";
  system?: string;
  prompt: string;
  json?: boolean;
}): Promise<{ text: string; usd: number }> {
  throw new Error("TODO: @anthropic-ai/sdk messages.create");
}
