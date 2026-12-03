# Keenable — UI réutilisable pour ZERO

> Relevé du 3 décembre 2026 : keenable.ai, keenable.ai/select, keenable.ai/terms, docs.keenable.ai (search, glossaire, SELECT, Time Machine, citations), un rapport SELECT public et le HTML du site (Framer). Le design de Keenable sert d'**inspiration** : notre outil garde **sa propre identité**.

## ⚠️ À lire d'abord : conditions d'utilisation (keenable.ai/terms, révisées le 3 octobre 2026)

- **Logo et nom** : ce sont des marques déposées, **sans licence d'usage sans accord écrit préalable**. Pas de logo Keenable dans notre UI sans leur accord : **le demander au workshop de 11:30**. Une mention texte « Search by Keenable » dans les crédits reste raisonnable.
- **Sorties de l'API** : licence pour un « usage interne ». Interdiction de **reconditionner les sorties en API (JSON, CSV, XML)** ou de les **diffuser telles quelles à des tiers**. Or notre API `/trace` et le MCP renvoient des résultats dérivés de Keenable à des agents tiers → **à clarifier au workshop**. Notre défense : on vend une **analyse** (courbe, patient zéro, R0), pas les résultats bruts.
- **Usage commercial** : « personal use only » sauf autorisation. À confirmer pour la vente de rapports.
- **Aucune obligation d'attribution** (pas de badge « Powered by » imposé). La doc recommande de **citer l'éditeur d'origine**, pas l'agrégateur.
- Les rapports SELECT portent l'avertissement « Keenable does not review, verify, or endorse its contents » : à garder si on réutilise un rapport.

## 1. Identité visuelle (relevée dans le HTML de keenable.ai)

| Couleur | Hex | Usage observé |
| --- | --- | --- |
| Encre | `#2A2A2A` | Texte et logo (de loin la plus fréquente) |
| Bleu Keenable | `#005CFF` | Accent principal, icône du logo |
| Bleu foncé | `#0342B3` | Mot « Keenable » dans le pied des rapports |
| Fond bleuté | `#EFF3FB` / `#F1F3F9` | Fonds de sections et de cartes |
| Blanc | `#FFFFFF` | Fond |
| Orange | `#FF7E38` (+ fond `#FFF2EB`) | Accent secondaire, badges |
| Turquoise | `#72D3D6` | Illustrations / graphiques |
| Vert | `#61CF71` | Illustrations / statuts |
| Violet | `#B967E6` | Illustrations |
| Crème | `#FFFDF7` | Badge « for free » |
| Rouge | `#E5484D` | Erreur |

- **Polices** : texte en **Inter**, titres en **Stack Sans Headline**, code et données en **Sometype Mono**.
- **Arrondis** : 12 px (cartes), 24-32 px (gros blocs), 8 px (petits éléments).
- **Style** : site Framer, fond clair, minimaliste, encre presque noire et bleu vif, illustrations colorées (turquoise, vert, violet, orange).

## 2. UI Keenable qu'on peut réutiliser

| Brique | Ce que c'est | Usage pour ZERO | Limites |
| --- | --- | --- | --- |
| **Rapports HTML SELECT** (`generate_html_report` via le MCP SELECT) | Page publique `https://select.keenable.ai/r/<slug>/<id>` : question « Asked: », résumé, visuel, tableau sourcé, méthode, boutons de partage X/LinkedIn/Reddit, pied « Made with Keenable SELECT » | Lien « Voir les sources (rapport Keenable) » pour les **mutations** d'une idée ; partage gratuit et sourcé | Plusieurs minutes de génération ; partir de result sets agrégés ; pas d'iframe documenté ; lien non répertorié, révocable (`revoke_html_report`) |
| **Citations SDK** `to_context()` / `toContext()` + `cited()` | Bloc texte numéroté `[n] Titre (url) - published <date>` ; `cited()` donne les URLs dans le même ordre | Sources numérotées sous le patient zéro et dans les rapports vendus | Texte seulement, l'affichage est à faire nous-mêmes ; options `max_chars`, `max_snippet_chars`, `include_dates` |
| **Résultats de recherche** | `title`, `url`, `snippet`, `published_at`, `acquired_at` (`description` est dépréciée et toujours vide) | Cartes de pages sur la carte d'épidémie | Afficher **`acquired_at`** (cf. [IDEA.md §7](../IDEA.md)) |
| **Cards Keenable** (`cards.keenable.ai/w/…`) | Réponses générées par Keenable (prix, taux…), valables un jour | **À désactiver** (`disable_cards: true`) : on veut de vraies pages | — |
| **Time Machine** | API seule, liste des versions d'une page | Construire **notre propre frise** des captures du patient zéro | Early Access, 403 si non activé |
| Console, widget de recherche, badge | Non trouvés comme éléments embarquables | — | — |

## 3. Motifs du site à reprendre pour ZERO

- **Structure d'un rapport SELECT** (question → résumé → visuel → tableau sourcé → méthode et limites → partage) → structure de notre **rapport « idée naissante »** vendu par Prospector.
- **Chaque ligne a sa source** (`evidence := true` ajoute la citation exacte) → chaque nœud de la carte d'épidémie s'ouvre sur sa page source et sa date de capture.
- **Citations numérotées** `[n]` + liste « Sources » → sous le patient zéro.
- **Frise de versions** (Time Machine) → frise de la page du patient zéro : « vue par Keenable le 18/02/2025 ».
- **Onglets de code** (TS, Python, Go, Rust, curl) → section « Pour les agents » de notre page (API + MCP).

Sources : https://keenable.ai · https://keenable.ai/select · https://keenable.ai/terms · https://docs.keenable.ai/select.md · https://docs.keenable.ai/guides/ground-answers-with-citations.md · https://docs.keenable.ai/glossary.md · https://docs.keenable.ai/products/search.md · https://docs.keenable.ai/api-reference/time-machine.md · https://select.keenable.ai/r/frontier-ai-researcher-moves-since-2025/JTPBEMWoebfxxOGuWyaqQg
