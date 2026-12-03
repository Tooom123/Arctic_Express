/**
 * M2 — Analyse. Contrats : analyze(TraceResult) → Analysis ; emerging(sector) → EmergingCandidate[].
 * (docs/context/Ideas_Tom.md §1.6, étapes 5-6, et §1.7 pour la présentation honnête du R0)
 *  - communautés : règles de domaine (reddit, news.ycombinator, substack, medium…) + LLM fast
 *  - mutations : SELECT SEM_EXTRACT/SEM_NORM ; repli LLM si published_at absent de SELECT
 *  - features de courbe → plus proche voisin dans references.ts → R0 (0-10) « au même stade que X au jour N »
 *  - emerging : SELECT SEM_EXTRACT_ALL sur WEB_SEARCH(..., published_after := '14d') → mini-courbes → R0
 */
import type { Analysis, EmergingCandidate, TraceResult } from "@/contracts/types";

export async function analyze(_t: TraceResult): Promise<Analysis> {
  throw new Error("TODO(M2)");
}

export async function emerging(_sector: string, _limit = 10): Promise<EmergingCandidate[]> {
  throw new Error("TODO(M2)");
}
