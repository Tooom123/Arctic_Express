# Architecture — ZERO × PROSPECTOR

> Base posée le 3 décembre 2026 au matin, à partir de la recommandation de [Ideas_Tom.md §★](context/Ideas_Tom.md). **À valider à 09:30–10:00** avec les tests GO / NO-GO (`scripts/go-no-go.sh`) et l'arbre de décision ci-dessous. Si on bascule sur SAY/DO ou un autre projet, les couches `lib/` (Keenable, CREEM, LLM, cache) et `contracts/` restent valables.

## 1. Le produit en une phrase

**ZERO** retrouve le *patient zéro* d'une idée sur le web (preuve datée par Keenable Time Machine), rejoue sa contagion comme une épidémie, et détecte les idées qui éclosent cette semaine. Il se paie en crédits CREEM. **PROSPECTOR** (optionnel, point de coupe 14:00) est une IA dont la vie est un wallet CREEM : chaque appel Keenable lui coûte de la vie, chaque rapport vendu lui en rend.

## 2. Vue d'ensemble

```
                   ┌───────────────────────────── Next.js (src/app) ─────────────────────────────┐
 Humains ────────► │  /            UI ZERO : trace, carte d'épidémie, radar, achat              │
 (VC, marques)     │  /prospector  page publique : cœur, journal, boutique, comptes, position    │
                   │  /api/v1/trace  /api/v1/emerging   (402 + checkout_url si pas de crédit)    │ ◄── Agents (HTTP)
                   │  /api/webhooks/creem               (HMAC, idempotent)                       │
                   └──────────────┬────────────────────────────────────────────┬──────────────────┘
                                  │                                            │
 Agents (MCP) ──► src/mcp ───────►│                                            │
                                  ▼                                            ▼
                  ┌──────── src/engine ────────┐                   ┌──── src/lib/creem ────┐
                  │ trace/   (M1) TraceResult  │                   │ sandbox, products,    │
                  │ analyze/ (M2) Analysis, R0 │                   │ checkouts, credits    │
                  └──────┬─────────────────────┘                   │ (wallets), webhooks   │
                         ▼                                         └──────────▲────────────┘
                  ┌── src/lib/keenable ──┐   ┌── src/lib/llm ──┐              │
                  │ search, fetch POST,  │   │ Anthropic       │              │
                  │ time machine, SELECT │   │ main / fast     │              │
                  └──────────┬───────────┘   └─────────────────┘              │
                             ▼                                                │
                  ┌── src/lib/cache (SQLite) : cache Keenable, traces, comptes, webhook_events ──┐
                  └───────────────────────────────────────────────────────────────────────────────┘
                                  ▲
 src/agent/prospector (process séparé, tick 10 min) ── appelle les MÊMES routes / le même moteur ──┘
```

## 3. Arborescence

| Chemin | Rôle | Owner |
| --- | --- | --- |
| `src/contracts/types.ts` | **Contrats gelés** entre modules (TraceResult, Analysis, Report, ProspectorState…) | Les 3 (accord requis) |
| `src/lib/config.ts` | Seule lecture de `process.env`, validée par zod | Les 3 |
| `src/lib/keenable/` | Client Keenable : retries, rate-limit, coût `usage`, cache, DEMO_MODE | M1 |
| `src/lib/creem/` | Client CREEM + vérification webhooks | M3 |
| `src/lib/llm/` | Client Anthropic avec coût | Partagé |
| `src/lib/cache/` | SQLite (better-sqlite3) | M1 |
| `src/engine/trace/` | Pipeline étapes 1-4 (variantes, courbe, patient zéro, liens) | M1 |
| `src/engine/analyze/` | Étapes 5-6 (communautés, mutations, R0, radar) + références | M2 |
| `src/app/` | UI + routes API Next.js | M3 |
| `src/mcp/` | Serveur MCP `trace_idea`, `emerging_ideas` | M3 |
| `src/agent/prospector/` | Boucle autonome + garde-fous | M3 (après 14:00) |
| `scripts/` | `go-no-go.sh`, `creem-bootstrap.ts`, `trace-cli.ts` | — |
| `data/` | SQLite + cache (ignoré) ; `data/demo/` = traces de secours versionnées | — |
| `docs/context/` | Toute la recherche de la veille (copie de `doc-contexct-arctic`) | — |

## 4. Contrats entre modules

```
M1  trace(req: TraceRequest, onStep: OnStep)      → TraceResult
M2  analyze(t: TraceResult)                       → Analysis
M2  emerging(sector, limit)                       → EmergingCandidate[]
M3  POST /api/v1/trace   { idea, months? }        → Report | 402 PaymentRequired
M3  GET  /api/v1/emerging?sector=&limit=          → EmergingCandidate[] | 402
M3  POST /api/webhooks/creem                      → 200 (idempotent)
MCP trace_idea(idea), emerging_ideas(sector)
```

Les types sont dans [`src/contracts/types.ts`](../src/contracts/types.ts). M1 et M2 peuvent travailler contre une **fixture JSON** (`data/demo/vibe-coding.trace.json`) dès 10:00 pour ne pas s'attendre.

## 5. Flux d'argent (CREEM)

1. Démarrage : `npm run creem:bootstrap` → sandbox (`POST /v1/sandboxes`, sans clé) + produits → valeurs à coller dans `.env`.
2. Achat : `POST /v1/checkouts` avec `metadata.account_id` → `checkout_url`.
3. Webhook `checkout.completed` (signature vérifiée, dédoublonné) → **notre code** appelle `credit` sur le wallet du compte (l'achat ne crédite pas tout seul).
4. Trace : `debit` idempotent (`debit_<traceId>`) ; solde insuffisant → **402** `{ error, checkout_url }` (humains et agents).
5. Index trop pauvre (< 5 pages) → `reverse` du crédit.
6. Prospector : même mécanique, wallet `unit_label: "life-cents"`, `freeze` à la mort, `unfreeze` à l'achat.

Prix de départ (hypothèses, [Ideas_Tom §1.11](context/Ideas_Tom.md)) : coût réel ~0,6-0,8 $ / trace ; **2,90 € la trace**, pack 10 = 29 €, radar 99 €/mois.

## 6. Règles transverses

- **Secrets** uniquement dans `.env` (repo public). `.env.example` tenu à jour par **celui qui ajoute la variable**, dans le même commit.
- **CREEM en test mode** (`creem_test_`, `test-api.creem.io`) sauf décision explicite des 3.
- **Keenable** : tout passe par `lib/keenable` (cache + coût). Fetch en **POST**. `as_of` RFC 3339 avec fuseau. Time Machine 20 req/s, `not_captured` facturé.
- **DEMO_MODE** : `record` pendant la journée sur les idées de démo, `cached` sur scène si le réseau flanche.
- **Logs lisibles** : chaque étape devient un `TraceStep` streamé (SSE) dans l'UI.
- README final : pitch, schéma, install < 5 commandes, parcours démo, section **Credits**.
- Petits commits fréquents, une branche/worktree par module, merge au moins toutes les heures.

## 7. Arbre de décision 09:30–10:00

```
Test 1 : Search "vibe coding" fenêtres janv.-avril 2025 → résultats datés de février 2025 ?
  ├─ OUI → Test 2 : Time Machine actif (versions = 200) ?
  │         ├─ OUI → ZERO complet (+ PROSPECTOR si M3 en avance à 14:00)
  │         └─ NON → ZERO avec preuve « non vérifiée », demander l'activation au workshop Keenable 11:30
  └─ NON → index peu profond
            ├─ Time Machine actif + pages d'entreprises capturées → SAY/DO (Ideas_Tom §2)
            └─ Sinon → ZERO limité aux idées 2026, radar mis en avant
```

## 8. Planning (EET)

| Créneau | M1 — Moteur | M2 — Analyse | M3 — Produit, argent, Prospector |
| --- | --- | --- | --- |
| 09:30-10:00 | Test de profondeur de l'index | Types + liste de références | `creem:bootstrap`, produits |
| 10:00-12:00 | Courbe + patient zéro | Communautés + graphe | Checkout, webhooks, wallets (**workshop CREEM 10:30**) |
| 12:00-14:00 | Preuves Time Machine, cache | Mutations, R0 (**workshop Keenable 11:30**) | Carte d'épidémie animée, API, MCP |
| **14:00** | **Point de coupe** : UI + CREEM de bout en bout ? → Prospector. Sinon ZERO seul. | | |
| 14:00-15:00 | Radar fiable | Backtest vibe coding (15 fév. 2025) | Prospector : wallet de vie, boucle, garde-fous, page |
| **15:00** | **Gel des fonctionnalités** | | |
| 15:00-18:00 | Traces `record`, vidéo YouTube, README + Credits, répétitions, **soumission avant 18:00** | | |

## 9. Démarrage

```bash
cp .env.example .env        # remplir KEENABLE_API_KEY, ANTHROPIC_API_KEY
npm install
set -a; source .env; set +a; bash scripts/go-no-go.sh
npm run creem:bootstrap     # puis coller les valeurs affichées dans .env
npm run dev
```
