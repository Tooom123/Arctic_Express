# CLAUDE.md — Arctic Express (ZERO × PROSPECTOR)

Lire avant toute tâche : [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), puis [docs/context/context.md](docs/context/context.md) (référence API CREEM §7.1 et Keenable §7.2) et [docs/context/Ideas_Tom.md](docs/context/Ideas_Tom.md) (§★ et §1).

## Règles
- Deadline **18:00 EET** le 3 décembre. Gel des fonctionnalités à 15:00. Démo qui marche > features.
- Repo **public** : aucun secret commité. Toute variable lue par le code passe par `src/lib/config.ts` ET est ajoutée à `.env.example` dans le même commit.
- `src/contracts/types.ts` est gelé : ajouter des champs optionnels OK, renommer/supprimer = accord des 3.
- Chacun reste dans son module (M1 `engine/trace` + `lib/keenable` + `lib/cache`, M2 `engine/analyze`, M3 `app` + `lib/creem` + `mcp` + `agent`). Pas d'édition croisée sans prévenir.
- CREEM en **test mode** uniquement. Webhooks : HMAC du corps brut, idempotence, 200 rapide. L'achat ne crédite pas le wallet : c'est notre handler.
- Keenable : uniquement via `src/lib/keenable` (cache, coût, DEMO_MODE). Fetch en POST. `as_of` RFC 3339 avec fuseau.
- Chaque étape d'agent → `TraceStep` lisible dans l'UI.
- Petits commits clairs. Toute lib/API utilisée → section Credits du README.
