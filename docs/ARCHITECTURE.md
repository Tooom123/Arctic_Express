# Architecture — HINDSIGHT (nom de travail)

> ⚠️ **À réécrire** : [IDEA.md](IDEA.md) a ajouté l'auto-amélioration de l'agent (§3.4) et le catalogue de benchmarks (§4), qui ne sont pas encore intégrés ici. La base ci-dessous (bac à sable, rapport, CREEM) reste valable.
>
> Le produit est décrit dans [IDEA.md](IDEA.md). Ce fichier dit **comment le construire** : modules, contrats, API, flux CREEM, planning.
> L'ancienne architecture ZERO × PROSPECTOR est dans l'historique git (commit `2aebf6d`). Les couches `lib/` (Keenable, CREEM, LLM, cache), `config.ts` et les scripts restent valables. `engine/`, `agent/prospector` et les routes `trace`/`emerging` sont des restes de ZERO, à réaffecter ou supprimer.

## 1. Vue d'ensemble

```
 Agent du client ──(MCP ou HTTP)──► src/sandbox  : search / fetch / now / submit_decision
 (ou notre agent démo)                 │   web figé au jour D, journal de chaque appel,
                                       │   filtre de ce qui est postérieur à D, vérif des preuves
                                       ▼
                              src/lib/keenable (as_of = D, cache, coût)
                                       ▲
 src/bench/orchestrator ── pour chaque jour D de la période : appelle l'agent avec (D, univers)
        │
        ▼
 src/bench/score ── courbes brute / prouvée, score, compteurs, coût
 src/bench/diagnose ── classe chaque décision perdante, stats par source, recommandations (Kimi sur Verda)
        │
        ▼
 src/app ── API /api/v1/runs (402 si pas de crédit), UI du rapport, comparaison v1 / v2
 src/lib/creem ── réserver / ajuster / rembourser, webhooks, certificat signé
 src/lib/llm ── Verda Inference (compatible OpenAI) : flash pour le volume, kimi pour le diagnostic
```

## 2. Modules et propriétaires

| Chemin | Rôle | Module |
| --- | --- | --- |
| `src/contracts/types.ts` | Contrats entre modules (à étendre avec les types du §3) | Les 3 (accord requis pour renommer ou supprimer) |
| `src/lib/config.ts` | Seule lecture de `process.env` (zod) | Les 3 |
| `src/lib/keenable/` | Client Keenable : `as_of`, retries, limite de débit, coût, cache, `DEMO_MODE` | M1 |
| `src/sandbox/` | Outils de l'agent testé (MCP + HTTP), journal `ToolCall`, filtre post-D, vérification des preuves (`ProofCheck`), datation de la première capture d'une entité | M1 |
| `src/bench/dataset/` | Base succès/échecs, univers d'actifs, cours journaliers, périodes A (diagnostic) et B (cachée) | M2 |
| `src/bench/orchestrator/` | Boucle des jours simulés, appel de l'agent, agrégation | M2 |
| `src/bench/score/` | Courbes brute/prouvée, score, compteurs | M2 |
| `src/bench/diagnose/` | Classement des décisions perdantes, stats, 3 recommandations | M2 |
| `src/agents/demo/` | Notre agent de démo v1 / v2 (prompt système versionné) sur Verda | M2 |
| `src/lib/llm/` | Client Verda Inference + coût | Partagé |
| `src/lib/creem/` | Client CREEM, wallets, webhooks, certificat | M3 |
| `src/lib/cache/` | SQLite : cache Keenable, runs, journaux, comptes, `webhook_events` | M1 |
| `src/app/` | UI + routes API | M3 |
| `src/mcp/` | Serveur MCP exposant les outils du bac à sable | M1 (outils) + M3 (auth, paiement) |

## 3. Contrats (proposition à valider par les 3 avant de toucher `types.ts`)

```ts
interface RunRequest {
  agent: { mode: "mcp" | "http" | "demo"; endpoint?: string; version?: string };
  period: { from: string; to: string };          // dates ISO, ex. 2024-01-01 → 2024-06-30
  holdout?: { from: string; to: string };         // période B cachée
  universe: string[];                             // identifiants d'actifs ou de tendances
  capitalUsd?: number;                            // défaut 10_000_000 (fictif)
  idempotencyKey: string;
}

interface ToolCall {                              // une ligne du journal, par appel de l'agent
  runId: string; simulatedDate: string; tool: "search" | "fetch" | "now" | "submit_decision";
  args: unknown; resultUrls: string[]; filteredFuture: number;   // résultats écartés car capturés après D
  costUsd: number; at: string;
}

interface Proof { url: string; quote: string; capturedAt?: string }

interface Decision {
  runId: string; simulatedDate: string; asset: string;
  side: "long" | "short" | "skip"; confidence: number;           // 0..1
  proofs: Proof[]; rationale: string;
}

interface ProofCheck {
  decision: string; url: string;
  status: "ok" | "captured_after_d" | "not_in_index" | "not_supported" | "entity_born_after_d";
}

type Diagnosis = "memory_not_evidence" | "never_searched" | "seen_not_opened" | "read_and_ignored" | "bad_timing";

interface Report {
  runId: string;
  pnl: { date: string; rawUsd: number; provenUsd: number }[];    // deux courbes
  score: number;                                                  // 0..100, même formule pour tous
  counters: { decisions: number; lookedIntoFuture: number; cheated: number; invented: number; validProofRate: number };
  bySource: { domain: string; decisions: number; hitRate: number }[];
  calibration: { bucket: string; predicted: number; actual: number }[];
  diagnosis: { decision: string; kind: Diagnosis; evidenceUrl?: string }[];
  recommendations: { text: string; estimatedFlips: number }[];   // classées par impact
  attempts: number;                                               // nb de runs du même agent (sur-ajustement)
  cost: { keenableUsd: number; llmUsd: number; creditsCharged: number };
  certificate: { hash: string; signature: string };
}
```

## 4. API

```
POST /api/v1/runs                  RunRequest → 202 { runId } | 402 { error: "insufficient_credits", checkout_url }
GET  /api/v1/runs/:id              → { status, progress, report? }
GET  /api/v1/runs/:id/stream       → SSE : ToolCall, Decision, ProofCheck en direct (atout démo)
POST /api/v1/runs/:id/replay       { agent.version } → 202 { runId }   (même passé, cache, période cachée incluse)
GET  /api/v1/runs/:a/compare/:b    → deux rapports côte à côte (v1 / v2)
POST /api/webhooks/creem           → 200 (HMAC du corps brut, idempotent)

MCP (agent testé, jeton lié au run) : search(query), fetch(url), now(), submit_decision(...)
Mode HTTP : l'orchestrateur appelle POST {endpoint}/step { date, universe, toolsUrl, token }
```

## 5. Flux d'argent (CREEM, test mode)

1. `npm run creem:bootstrap` : sandbox + produits (`backtest_day`, `improvement_report`, abonnement).
2. `POST /api/v1/runs` sans crédit : **402** avec `checkout_url` (`POST /v1/checkouts`, `metadata.account_id`).
3. Webhook `checkout.completed` (signature vérifiée, dédoublonné) : **notre code** appelle `credit`.
4. Lancement : **réservation** = `debit` du coût estimé (jours × actifs), `idempotency_key = run_<idempotencyKey>`.
5. Fin : ajustement (`reverse` de la différence). Échec du run : `reverse` total.
6. Rapport livré avec le **certificat signé** (hash du rapport + signature serveur).

## 6. Keenable

- Tout passe par `src/lib/keenable` (cache + coût). Fetch en **POST**. `as_of` en RFC 3339 avec fuseau.
- Time Machine : 20 req/s, `not_captured` facturé. **Pas encore activé sur notre compte (403)** : priorité absolue.
- Repli sans Time Machine : `search` avec `acquired_before = D`, et l'agent ne voit que titre + extrait (pas de `fetch` de la page actuelle).
- Ne jamais dater avec `published_at` seul (pages SEO antidatées) : la date qui compte est la **capture**.
- **Conditions d'utilisation** : revente de sorties Keenable à des tiers à clarifier (BYOK ou accord), voir [QUESTIONS.md](QUESTIONS.md).

## 7. Règles transverses

- **Secrets** uniquement dans `.env` (repo public). Variable ajoutée = `config.ts` + `.env.example` dans le même commit.
- **CREEM en test mode** uniquement.
- **DEMO_MODE** : `record` pendant la journée, `cached` sur scène si le réseau flanche.
- Chaque appel d'outil et chaque décision est streamé dans l'UI (SSE).
- Aucun chiffre de démo inventé : tout montant affiché vient d'un run enregistré.
- README final : pitch, schéma, install en moins de 5 commandes, parcours démo, **Credits** (Keenable, CREEM, Verda, source des cours, libs).

## 8. Planning (EET)

| Créneau | M1 — Bac à sable | M2 — Données, score, diagnostic | M3 — Argent et produit |
| --- | --- | --- | --- |
| Maintenant → 12:00 | `as_of`, outils, journal, filtre post-D ; **activation Time Machine** | Univers 20-30 actifs, cours, base succès/échecs, agent v1 sur Verda | `creem:bootstrap`, 402, webhooks, wallets |
| 12:00 → 13:00 | Vérification des preuves, première capture d'une entité | Orchestrateur + courbes + compteurs | API `runs`, SSE, squelette UI |
| **13:00** | **Run de bout en bout** (v1, 1 mois, 5 actifs) | | |
| 13:00 → 14:00 | Fiabilité, cache, coût | Diagnostic + recommandations, v2 | Réserver/ajuster/rembourser, certificat, UI rapport |
| **14:00** | **v2 sur période cachée** (sinon boucle montrée honnêtement) | | Comparaison v1 / v2 |
| 14:00 → 15:00 | Runs `record` | Runs complets de démo | Démo 402 → achat → crédits |
| **15:00** | **Gel** | | |
| 15:00 → 18:00 | Vidéo YouTube, README + Credits, résumé Discord Verda, répétitions, **soumission avant 18:00** | | |

## 9. Démarrage

```bash
cp .env.example .env        # KEENABLE_API_KEY, VERDA_INFERENCE_API_KEY, CREEM (après bootstrap)
npm install
set -a; source .env; set +a; bash scripts/go-no-go.sh
npm run creem:bootstrap     # puis coller les valeurs affichées dans .env
npm run dev
```
