/**
 * M1 — Moteur de trace. Contrat : trace(idea, onStep) → TraceResult.
 * Pipeline (docs/context/Ideas_Tom.md §1.6, étapes 1-4) :
 *  1. variantes (LLM fast) → requête Keenable avec "…" OR …
 *  2. courbe : Search par fenêtre (semaine ; mois au-delà de 12 mois) sur `months`, en parallèle (≤ KEENABLE_MAX_RPS)
 *  3. patient zéro : 10 pages les plus anciennes → Time Machine fetch as_of = published_at + 7 j → plus ancien PROUVÉ
 *  4. liens : Fetch POST content.links sur les ~30 premières pages → CitationEdge[]
 * Chaque étape émet un TraceStep (SSE vers l'UI).
 */
import type { OnStep, TraceRequest, TraceResult } from "@/contracts/types";

export async function trace(_req: TraceRequest, _onStep: OnStep): Promise<TraceResult> {
  throw new Error("TODO(M1)");
}
