/**
 * PROSPECTOR — mise en scène optionnelle (point de coupe 14:00). Client de ZERO comme les autres :
 * aucun code dédié dans le moteur. (docs/context/Ideas_Tom.md §★.3, §3.3-3.5)
 *
 * vie(t) = vie(0) + ventes nettes CREEM − coûts Keenable − coûts LLM − coût d'existence
 * Wallet de vie = compte CREEM Customer Credits unit_label "life-cents" : debit par dépense (reference = id d'appel),
 * credit par vente (webhook). vie ≤ 0 → freeze + page noir et blanc ; un achat → unfreeze.
 *
 * Garde-fous CODÉS (hors LLM) : actions fermées (ProspectorAction), plafond de dépense/heure,
 * prix plancher/plafond, aucune action sortante hors boutique + page, kill switch,
 * séparation des privilèges (le module qui lit le web n'a pas la clé CREEM d'écriture).
 */
import type { ProspectorAction, ProspectorState } from "@/contracts/types";

export async function loadState(): Promise<ProspectorState> {
  throw new Error("TODO(M3)");
}

/** Le LLM propose, le code dispose : decide() renvoie une action, enforceGuardrails() peut la remplacer par rest. */
export async function decide(_s: ProspectorState): Promise<ProspectorAction> {
  throw new Error("TODO(M3)");
}

export function enforceGuardrails(a: ProspectorAction, _s: ProspectorState): ProspectorAction {
  return a; // TODO(M3)
}

export async function tick(): Promise<void> {
  throw new Error("TODO(M3)");
}
