# Questions — ouvertes et tranchées

> Consolidation au 3 décembre 2026 (matin) des questions de [context.md §12](context/context.md), [Ideas_Tom.md §7](context/Ideas_Tom.md), [sponsor_feasibility.md §7](context/research/sponsor_feasibility.md) et [was_price.md §14](context/was_price.md), recoupées avec la page officielle Hackiterate ([hackathon-official.md](hackathon-official.md)).
> **Règle** : quand une réponse tombe (workshop, Discord, test), cocher la case, écrire la réponse et la source, et mettre à jour `.env.example` si elle change une variable.

## 1. Tranchées par la page officielle

| # | Question | Réponse | Impact |
| --- | --- | --- | --- |
| 1 | Heure du round 1 : 18:15 ou 19:30 ? | **18:15**. 6 salles de 8 équipes : **1:30 de démo + 1:30 de pitch (3 min), puis 1:30 de Q&A**. Top 2 par salle → 12 finalistes sur scène à **20:00** (**2:30 pile**). Top 40 annoncé à 21:00. | Préparer **deux** formats : round 1 (1:30 démo + 1:30 pitch) et finale (2:30 tout compris) |
| 2 | Que soumettre ? | Vidéo 2 min **sur YouTube** (obligatoire), courte description, repo GitHub **public**, avant **18:00**. On est jugé sur la présentation live, pas sur la vidéo. | Vidéo = simple capture d'écran |
| 3 | Barème | 5 × 20 : exécution technique, intégration CREEM + Keenable, logique business, créativité, démo. Ventes / traction : 0 point au Ground Hack. | Pas besoin de vraies ventes |
| 4 | Détails Verda | €10 000 de crédits pour le top 3 (10k / 5k / 2,5k). Verda doit faire tourner une partie du produit, documenter le process, poster un résumé sur leur Discord. Code **ARCTIC-EXPRESS-2026** (500 €). Ground Hack uniquement. | Option : servir le LLM fast via Verda Inference API |
| 5 | Horaires workshops | CREEM **10:30**, Keenable **11:30**, AWS 13:00 (Design Factory), boat 14:00, Verda 15:00 | Déjeuner 11:00-13:00 se chevauche : manger en décalé |
| 6 | Crédits Anthropic | 100 $ / participant, actifs du jeudi 08:00 au dimanche 23:59 (heure d'Helsinki) | 300 $ pour l'équipe |
| 7 | Challenge boat | Jugé par Kirill **avant 18:15** le jeudi ; 50 % profondeur technique / 50 % démo ; chiffres + baseline + script rejouable | Prospector sur VM boat = candidat naturel |
| 8 | Lien Discord | Officiel : **https://discord.gg/yFFDfuJAf** (différent de celui noté dans context.md §13) | Utiliser celui-ci |

## 2. Encore ouvertes — à poser au workshop CREEM (10:30)

- [ ] Les wallets **Customer Credits** sont-ils disponibles avec une clé de **sandbox** (`POST /v1/sandboxes`) ? Et les meters / usage-based billing ?
- [ ] Un agent peut-il créer et modifier des **produits et prix en continu** (Prospector) sans revue manuelle en test mode ?
- [ ] Le marketplace **Sell to AI Agents** (`seller_access`) est-il accessible aux équipes du hackathon ? Quel parcours d'achat autonome est réellement activé ?
- [ ] Des **rapports d'analyse générés par IA** tombent-ils dans la catégorie « IA générative » restreinte ?
- [ ] Endpoint de **remboursement** et comportement des **reversals** (`credits.reversed`) disponibles en test ?
- [ ] Peut-on rattacher un **fichier différent par commande** (rapport généré) ou seulement un fichier fixe par produit ?
- [ ] `freeze` / `unfreeze` d'un compte de crédits : disponibles via API ?
- [ ] Noms exacts des webhooks crédits (`credits.granted`, `credits.consumed`, `customer_credits.exhausted` ?)
- [ ] Limites de débit en test ?
- [ ] **Comment les juges vérifient-ils l'intégration CREEM ?** (dashboard, transactions, ledger ?)

## 3. Encore ouvertes — à poser au workshop Keenable (11:30)

- [ ] **Profondeur de l'index** : jusqu'où remonte `published_at` ? Couverture 2024-2025 ? *(testé à 09:30 par `scripts/go-no-go.sh`, décisif pour ZERO)*
- [ ] **Time Machine** activé pour les clés des participants ? Sinon, activable dans la journée ? *(test 2 du script)*
- [ ] `published_at` est-il exposé comme colonne dans **SELECT** (`WEB_SEARCH`) ?
- [ ] Les **tweets / posts X** sont-ils dans l'index ? Et Reddit, HN, Substack ?
- [ ] **Monitors** (mode recherche) : délai des premiers résultats, webhook disponible ? Suivi de page déployé ?
- [ ] **Limites de débit** de nos clés pendant le hack (10 req/s org ?) et crédits offerts ?
- [ ] **Conditions d'utilisation** : peut-on revendre une analyse dérivée de Keenable via notre API/MCP (les ToS interdisent de reconditionner les sorties en JSON/API et limitent à un usage personnel/interne) ? Peut-on afficher le logo Keenable ? (voir [ui/keenable-ui.md](ui/keenable-ui.md))
- [ ] Y a-t-il des « idées Keenable » pour le track principal, en plus de celles de CREEM ?
- [ ] **Pour HINDSIGHT** : un client peut-il brancher **sa propre clé Keenable** (BYOK) sur notre bac à sable, pour rester dans les conditions d'utilisation ? Sinon, un accord est-il possible (on leur amène des fonds clients) ?
- [ ] **Time Machine** : activation sur notre clé (le `request_id` du 403 est dans `doc-contexct-arctic`).

## 4. Encore ouvertes — équipe / logistique

- [x] **Choix du projet** : HINDSIGHT, backtest d'agents de prédiction avec diagnostic (décision des 3, voir [IDEA.md](IDEA.md)). ZERO × PROSPECTOR abandonné.
- [ ] Qui prend M1 / M2 / M3 ? Qui va à quel workshop (CREEM 10:30, Keenable 11:30) ?
- [ ] **Point de coupe 14:00** : v2 bat-elle v1 sur la période cachée ?
- [ ] Source des **cours journaliers** pour l'univers d'actifs (gratuite, créditée).
- [ ] Dates limites de connaissances réelles des modèles Verda (pour la prime de mémoire, en bonus).
- [ ] Hébergement de la démo (Vercel ? VM boat ?) et URL publique pour les webhooks CREEM.
- [ ] Format et règles du **challenge du train** (communiqués au top 40 seulement).
- [ ] On vise un challenge annexe ? boat (Prospector sur VM) / Verda (LLM fast) — sans voler de temps au main track.
