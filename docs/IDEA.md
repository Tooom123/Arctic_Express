# L'idée — ZERO × PROSPECTOR

> Version de travail du 3 décembre 2026, ~09:15 EET, **à débattre avant 10:00**. Source détaillée : [context/Ideas_Tom.md](context/Ideas_Tom.md) (§★ et §1). Archi : [ARCHITECTURE.md](ARCHITECTURE.md). Questions : [QUESTIONS.md](QUESTIONS.md).

## 1. En une phrase

**ZERO voit les idées naître sur le web** : il retrouve le *patient zéro* de n'importe quelle idée, rejoue sa contagion comme une épidémie, et repère celles qui éclosent cette semaine. On le prouve en le confiant à **Prospector**, une IA qui doit vendre ce qu'elle trouve pour rester en vie.

## 2. Le problème

- Toute la valeur d'une tendance est **au début**. Google Trends et Exploding Topics la voient quand les volumes de recherche ont déjà décollé : trop tard pour un VC, une marque ou un journaliste.
- Personne ne sait répondre proprement à « **d'où vient cette idée ?** » : qui l'a dite en premier, qui l'a transmise à qui.
- Les outils mesurent **combien** on en parle, pas **le chemin de contagion** (niche → forums tech → médias → grand public), qui est justement ce qui permet de reconnaître une épidémie à son début.
- La recherche académique le fait (mèmes en image, Stanford CSCW 2022, Zannettou et al.), **aucun produit ne le fait sur le texte du web entier**.

## 3. Ce que fait ZERO

1. **Trace** : on tape une idée (« vibe coding »). ZERO génère ses variantes, découpe le web semaine par semaine et dessine la **courbe de contagion** (domaines distincts observés).
2. **Patient zéro** : la plus ancienne page qui parle vraiment de l'idée, avec une **preuve de capture datée** par Keenable.
3. **Carte d'épidémie** : ▶ Play, et en 20 s les domaines s'allument à leur date, colorés par communauté (blog, forum, HN/Reddit, presse tech, grand public…), avec les liens « qui cite qui ».
4. **Mutations** : comment la définition de l'idée a changé dans le temps (Keenable SELECT).
5. **R0** : un score de ressemblance avec des épidémies passées connues. On le présente honnêtement : « au même stade que *vibe coding* à son jour 20 », pas « ça va exploser ».
6. **Radar** : les idées qui éclosent **cette semaine**, chacune avec sa mini-courbe et son R0.

## 4. Prospector — la mise en scène (si on a le temps, coupe à 14:00)

- Une IA née ce matin avec **10 € de vie**, tenue dans un wallet CREEM Customer Credits.
- **Keenable est ses yeux et son coût** : chaque recherche lui retire de la vie. **CREEM est son sang** : chaque rapport vendu lui en rend.
- Elle utilise ZERO, **crée elle-même ses produits** dans sa boutique CREEM et fixe ses prix selon sa faim, entre un plancher et un plafond codés.
- Page publique : un cœur qui bat, son journal, sa boutique, ses comptes, sa position (Espoo → train → Laponie).
- À 0 € elle meurt (compte gelé, page en noir et blanc). Le jury peut la ressusciter en achetant un rapport.
- Garde-fous **codés, hors LLM** : 6 actions fermées, plafond de dépense par heure, aucune action sortante hors boutique et page, kill switch.
- Pas un deuxième produit : c'est un **client de ZERO comme les autres**, et la preuve vivante que ZERO vaut quelque chose.

## 5. Qui paie

| Client | Offre (hypothèse) |
| --- | --- |
| VC et scouts (le jury compte des VC) | Radar sectoriel, 99 €/mois |
| Marques, agences, journalistes | 10 traces pour 29 € (2,90 € / trace) |
| Agents IA de veille et d'investissement | Paiement à l'appel en crédits CREEM, via API ou MCP (402 → `checkout_url`) |
| Grand public | 1 trace gratuite par jour (acquisition, partage) |

Coût réel estimé : ~0,6-0,8 $ par trace (Keenable + LLM), soit ~75 % de marge brute après frais CREEM. Un panneau de marge affiche le coût réel de chaque trace.

## 6. Pourquoi les deux sponsors sont indispensables

- **Keenable** : le seul web interrogeable **dans le temps** par API (dates de capture, Time Machine, SELECT, Monitors). Sans lui, pas de patient zéro prouvé.
- **CREEM** : boutique créée par l'app (sandbox sans clé), crédits natifs avec débit et remboursement, abonnement radar, agents payeurs, et un agent qui opère sa propre boutique (Prospector = « agent-operated billing » de CREEM 2.0).

## 7. Ce qu'on a vérifié ce matin (09:00 EET)

| Test | Résultat |
| --- | --- |
| Anthropic (`claude-haiku-5-5`) | ✅ OK |
| Verda Inference (`/v1/models`, chat `deepseek-4-1-flash-1017`) | ✅ OK, ~2 s. Modèles : `deepseek-4-1-flash-1017`, `glm-5-4`, `kimi-k3-1-pro` |
| boat (`/me`, `/limits`) | ✅ clé valide, mais **palier trial** : 2 sandboxes actives max, `blockedReason: subscription_required` → réclamer le code ARCTIC- ou voir Kirill |
| Keenable avec clé | ⏳ `KEENABLE_API_KEY` pas encore dans `.env` |
| CREEM | ⏳ site lent, clé pas encore récupérée (`npm run creem:bootstrap` peut créer la sandbox sans clé) |
| Keenable **public** (sans clé) — profondeur d'index | ✅ fonctionne, voir ci-dessous |

### ⚠️ Découverte qui change le moteur : `published_at` n'est pas fiable, `acquired_at` l'est

- Recherche `"vibe coding"` avec `published_after/before` : **50 résultats en juin 2024 et 50 en janvier 2025**, alors que le terme a été inventé par Karpathy le **2 février 2025**. Beaucoup de pages ont un `published_at` par défaut au 1er du mois ou de l'année (un arXiv de juillet 2025 daté du 01/01/2025, des guides 2026 datés de 2024).
- Les `acquired_at` (date de **capture** par Keenable) de ces résultats sont tous en 2026.
- Avec les filtres **`acquired_after/before`**, l'histoire devient juste :
  - capturées entre le 15 janvier et le 1er mars 2025 : seulement **2 pages** qui parlent vraiment de vibe coding, capturées le **18 février 2025** (publiées le 3 février : « OpenAI co-founder promotes vibe coding ») ;
  - capturées entre mars et juin 2025 : **50 sur 50** en parlent. On voit l'épidémie.
- La recherche est sémantique : la phrase exacte n'est pas garantie. Il faut **filtrer nous-mêmes** les résultats sur titre, snippet ou contenu.

**Conséquences pour le moteur (M1)** :
1. La courbe se construit sur **`acquired_at`**. `published_at` n'est qu'un indice, gardé seulement s'il est cohérent (≤ `acquired_at`, pas un 1er du mois à minuit, pas avant la naissance plausible du terme).
2. Le patient zéro est **la plus ancienne capture** qui mentionne vraiment l'idée. La date de capture est déjà une preuve d'existence, Time Machine la renforce.
3. Post-filtre obligatoire : la page doit contenir une variante de l'idée.
4. Bonus pitch : « Les dates de publication mentent. ZERO se fie à ce que Keenable a **vu**, et quand. » C'est un vrai argument pour Keenable.

**Verdict provisoire** : ZERO est **faisable**. L'index remonte à 2016 en capture, et l'épidémie *vibe coding* de 2025 est visible. Il reste à vérifier avec la clé : Time Machine, SELECT, limites de débit.

## 8. Démo (round 1 : 1:30 démo + 1:30 pitch, puis 1:30 de Q&A)

| Temps | Écran | Message |
| --- | --- | --- |
| 0-10 s | Le cœur de Prospector bat : 6,40 € de vie | « Née ce matin avec 10 €. Chaque regard sur le web lui coûte de la vie. » |
| 10-40 s | ZERO sur « vibe coding » : patient zéro daté, puis ▶ l'épidémie | « La première page qui a dit vibe coding, et comment l'idée a contaminé le web. » |
| 40-60 s | Radar : une idée de cette semaine, R0 7,8, rapport en vente, créé par l'agent | « Personne dans cette salle ne connaît encore ce mot. » |
| 60-80 s | Un juré achète (carte test CREEM) : webhook, crédit, le cœur accélère | « Vous venez de la nourrir. » |
| 80-90 s | Comptes : revenus contre coûts Keenable et LLM | « Keenable est ses yeux, CREEM son sang. » |

Secours : `DEMO_MODE=cached` avec des traces enregistrées pendant la journée.

## 9. Risques

| Risque | Parade |
| --- | --- |
| Dates de publication fausses | Courbe sur `acquired_at` (cf. §7) |
| Patient zéro réel hors index (un tweet) | Afficher « source citée hors index » ; on ne prétend pas à l'exhaustivité |
| R0 perçu comme du pipeau | Vocabulaire prudent + backtest : ZERO aurait-il vu vibe coding avant mars 2025 ? |
| Time Machine non activé | La date de capture suffit comme preuve de base ; demander l'activation au workshop 11:30 |
| Latence (~100 recherches par trace) | Parallélisme borné, cache SQLite, traces de démo pré-calculées |
| Deux histoires, le jury se perd | Une seule promesse : « ZERO voit les idées naître ». Prospector n'en est que la preuve |
| « Gadget » | Payeurs clairs (VC, marques, agents) ; Prospector montre un agent qui opère une boutique CREEM de A à Z |

## 10. Score estimé (barème officiel)

| Tech | Intégration | Business | Créativité | Démo | Total |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 16 | 20 | 17 | 20 | 20 | **93** (estimation interne, optimiste) |

## 11. Alternatives si on n'est pas convaincus

- **SAY/DO** : les promesses d'une entreprise (roadmaps, « coming soon ») face à ce qu'elle a livré. Même moteur temporel. ([Ideas_Tom §2](context/Ideas_Tom.md))
- **Was-Price** : détecteur de fausses promos via l'historique de prix. ([was_price.md](context/was_price.md))
- **Idées CREEM** : Pricing Lab, « add payments to my repo », agent qui vend à des agents. Beaucoup d'équipes les feront.

## 12. À trancher ensemble avant 10:00

1. ZERO × Prospector, ZERO seul, ou une alternative ?
2. Qui prend M1 (moteur + Keenable), M2 (analyse, R0, radar), M3 (UI, CREEM, MCP, Prospector) ?
3. Qui va au workshop CREEM (10:30) et Keenable (11:30), avec les questions de [QUESTIONS.md](QUESTIONS.md) ?
