# CLAUDE.md — Arctic Express (HINDSIGHT, nom de travail)

Lire avant toute tâche : [docs/IDEA.md](docs/IDEA.md) (le produit retenu), [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) (modules, contrats, API), puis [docs/context/context.md](docs/context/context.md) (référence API CREEM §7.1 et Keenable §7.2). ZERO × PROSPECTOR est abandonné : ne pas s'en inspirer.

## Règles
- Deadline **18:00 EET** le 3 décembre. Gel des fonctionnalités à 15:00. Démo qui marche > features.
- Repo **public** : aucun secret commité. Toute variable lue par le code passe par `src/lib/config.ts` ET est ajoutée à `.env.example` dans le même commit.
- `src/contracts/types.ts` est gelé : ajouter des champs optionnels OK, renommer/supprimer = accord des 3.
- Chacun reste dans son module (M1 `sandbox` + `lib/keenable` + `lib/cache` + outils MCP, M2 `bench/*` + `agents/demo`, M3 `app` + `lib/creem` + auth/paiement MCP). Pas d'édition croisée sans prévenir.
- CREEM en **test mode** uniquement. Webhooks : HMAC du corps brut, idempotence, 200 rapide. L'achat ne crédite pas le wallet : c'est notre handler.
- Keenable : uniquement via `src/lib/keenable` (cache, coût, DEMO_MODE). Fetch en POST. `as_of` RFC 3339 avec fuseau.
- Chaque appel d'outil et chaque décision de l'agent testé → streamé dans l'UI (SSE).
- LLM via **Verda Inference** (`src/lib/llm`), pas d'autre fournisseur sans accord.
- Aucun chiffre de démo inventé : tout montant affiché vient d'un run enregistré.
- Petits commits clairs. Toute lib/API utilisée → section Credits du README.
