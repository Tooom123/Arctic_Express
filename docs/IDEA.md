# L'idée retenue — HINDSIGHT (nom de travail)

> **Décision de l'équipe (les 3)** : on abandonne ZERO × PROSPECTOR. On construit un **environnement de backtest pour agents de recherche et de prédiction**, avec diagnostic et boucle d'amélioration.
> L'ancienne version de ce fichier est dans l'historique git (commit `2aebf6d`). Archi et contrats : [ARCHITECTURE.md](ARCHITECTURE.md). Questions ouvertes : [QUESTIONS.md](QUESTIONS.md).

## 1. En une phrase

**On renvoie l'agent de prédiction d'un trader ou d'un fonds dans le passé, avec seulement le web de chaque jour. On lui rend sa courbe d'argent, le nombre de fois où il a triché avec le futur, et quoi changer pour gagner plus. Puis on le prouve en améliorant notre propre agent devant le jury.**

Pitch de scène (anglais) :

> "Every fund is building AI agents that read the web and make calls. Before trusting one with real money, you backtest it. But the model already remembers the future, so the backtest lies. HINDSIGHT replays the past with the web exactly as it was that day, catches every call made without dated proof, and tells you what to change. We did it on our own agent: same model, new prompt, +X % on a period it had never seen."

## 2. Le problème

- Les hedge funds et les fonds de VC construisent des **agents qui lisent le web et prennent des décisions**. Keenable nous l'a confirmé : Time Machine est en bêta chez un hedge fund, justement pour backtester des agents.
- Un backtest d'agent LLM **ment de deux façons** :
  1. l'agent cherche sur le web **d'aujourd'hui** (il lit la suite de l'histoire) ;
  2. le modèle **se souvient du futur** : il a été entraîné après la période testée.
- Et même quand le score est juste, **personne ne dit quoi changer** dans l'agent.

## 3. Ce que fait le produit

### 3.1 Le client branche son agent

- Il choisit une **période** (ex. 2024) et un **univers** (actifs et tendances).
- Pour chaque jour simulé D, notre orchestrateur appelle son agent. L'agent n'utilise **que nos outils** (MCP ou HTTP) :
  - `search(query)` et `fetch(url)` : le web **tel qu'il était au jour D** (Keenable Time Machine, `as_of = D`) ;
  - `now()` : renvoie D, jamais la vraie date ;
  - `submit_decision(asset, side, confidence, proofs[])` : la décision, **avec ses preuves** (URL + citation).
- **Limite honnête** : on ne note que ce qui passe par nos outils. Une décision sans preuve valide est comptée comme venant de la mémoire du modèle.

### 3.2 Il reçoit un rapport

| Élément | Définition |
| --- | --- |
| **Courbe d'argent (série temporelle)** | Capital simulé (ex. 10 M$ fictifs) jour par jour. **Deux courbes** : *rendement brut* (toutes les décisions) et *rendement prouvé* (seulement les décisions dont la preuve est valide). L'écart entre les deux = ce que l'agent doit à la mémoire et à la triche. |
| **Score** | Sur 100, à partir du rendement prouvé, du taux de réussite et du taux de preuves valides (formule exacte à fixer par M2, la même pour tous les agents). |
| **« A regardé dans le futur »** | Tentatives d'accès à de l'information postérieure à D : résultats ou pages dont la capture est après D, filtrés par le bac à sable. |
| **« A triché »** | Décisions qui citent une chose **née après D** (sa première capture Keenable est postérieure à D) ou qui n'ont aucune page antérieure à D pour les étayer. |
| **« A inventé »** | Preuves hallucinées : URL absente de l'index à la date D, ou page qui ne dit pas ce que l'agent affirme. |
| **Coût** | Appels Keenable et LLM, crédits CREEM consommés. |

### 3.3 Le diagnostic : quoi changer

On voit chaque recherche, chaque page lue et chaque décision. Chaque **décision perdante** est classée, et chaque classe donne une correction :

| Diagnostic | Comment on le sait | Quoi changer |
| --- | --- | --- |
| **Mémoire, pas preuve** | Preuve absente ou invalide | Rendre la preuve obligatoire, changer le prompt ou le modèle |
| **N'a jamais cherché** | La bonne page existait avant D (on la retrouve après coup dans le web figé), aucune requête de l'agent ne pouvait la trouver | Ajouter des sources ou des requêtes |
| **A vu mais pas ouvert** | Page présente dans ses résultats, jamais lue | Revoir le tri et le filtrage des résultats |
| **A lu et ignoré** | Page lue, décision contraire | Revoir le raisonnement (prompt ou modèle) |
| **Bonne idée, mauvais moment** | Le signal existait N semaines plus tôt | Ajuster ses seuils de déclenchement |

S'y ajoutent des statistiques globales : réussite par source (« Reddit : 35 %, communiqués officiels : 70 % »), calibration (« sûr à 90 %, juste à 60 % »), coût par bonne décision.

Le rapport se termine par **3 recommandations classées par impact estimé**, par exemple : « ajouter les communiqués officiels aurait retourné 6 de vos 14 décisions perdantes ».

### 3.4 La boucle d'amélioration (le cœur de la démo)

1. **Version 1** de notre agent de démo : rapport et diagnostic.
2. On applique les recommandations : **prompt système**, sources, règle de preuve.
3. **Version 2**, rejouée sur le même passé (cache, donc rapide et peu coûteux), puis **sur une période cachée** qu'aucune version n'a vue.
4. « Regardez : sur la période cachée, la version 2 aurait fait **+X M$ de plus**. » X est **mesuré, jamais inventé**.

**Garde-fous contre le sur-ajustement au passé** (les quants poseront la question) :
- le diagnostic se fait sur la **période A** et le score final sur une **période B cachée** ;
- on **compte les tentatives** : 20 réglages avant un bon score valent moins qu'un seul, et le rapport l'affiche.

## 4. Les données

- **Notre base** : des tendances, entreprises et événements **qui ont marché et qui ont échoué** (pas seulement les succès, sinon le benchmark est biaisé). Pour chacun : date, résultat connu, actif lié s'il existe. Elle sert à générer les questions et les jours de test.
- **L'univers de démo** : 20 à 30 actifs cotés liés à des tendances (IA, semi-conducteurs, crypto, etc.), pour pouvoir calculer de l'argent. Une tendance sans actif coté donne un score, pas d'argent.
- **Les cours** : source publique de cours journaliers à choisir (hypothèse : un CSV gratuit, à vérifier et à créditer dans le README).
- **Les runs des clients restent privés.** La base qu'on construit et enrichit au fil des benchmarks est notre actif.

## 5. Qui paie, et comment (CREEM, d'agent à agent)

| Produit CREEM | Pour qui | Mécanique |
| --- | --- | --- |
| **Backtest à l'usage** | L'agent du client, souvent lancé par sa CI à chaque nouvelle version | Crédits par **jour simulé**. Premier appel sans crédit : **402 + `checkout_url`**. Recharge automatique, plafond par clé. |
| **Rapport d'amélioration** | Le fonds | Crédits par rapport (diagnostic + recommandations + rejeu sur période cachée) |
| **Abonnement SaaS** | Hedge funds, fonds VC | Mensuel : N runs inclus, historique, comparaison de versions |

Fiabilité du comptage :
- **réserver puis ajuster** : on débite l'estimation au lancement, on rembourse la différence à la fin (`reverse`) ;
- **remboursement automatique** si le run échoue (Keenable en panne, run interrompu) ;
- **clé d'idempotence** fournie par l'agent : jamais facturé deux fois ;
- **certificat signé** en fin de run, lisible par une machine : période, score, compteurs, coût. L'agent de risque du fonds peut le vérifier.

Rappel : l'achat ne crédite pas le wallet tout seul. C'est notre handler `checkout.completed` qui appelle `credit`.

**Ce qu'on ne fait pas** : on vend un **outil d'évaluation et un signal**, jamais de paris (interdits par CREEM).

## 6. Pourquoi chaque sponsor est indispensable

- **Keenable** : Time Machine (`search` et `fetch` à une date, `versions`) pour le web figé ; filtres `acquired_*` ; datation de la **première capture** pour attraper ce qui est né après D. C'est le produit qu'ils vendent déjà aux hedge funds : on en fait un outil prêt à l'emploi.
- **CREEM** : paiement d'agent à agent, à l'usage, avec réservation, remboursement et idempotence.
- **Verda** : l'agent de démo (v1, v2) et les juges internes (vérification des preuves, diagnostic) tournent sur **Verda Inference** (`deepseek-4-1-flash-1017` pour le volume, `kimi-k3-1-pro` pour le diagnostic). À documenter + résumé sur leur Discord pour le prix Verda.

## 7. Notre avantage face aux autres plateformes de backtest

- Les autres (FutureSearch, Parallel Lookback, Perplexity Time Machine, simulateurs maison des fonds) fournissent **le web du passé**.
- Nous ajoutons : **la preuve obligatoire et vérifiée**, le **rendement prouvé** face au rendement brut, et le **diagnostic qui dit quoi changer**, validé sur une période cachée.
- Ce qu'on ne prétend pas : détecter une fuite **implicite** dans un raisonnement isolé. On la borne par l'écart brut / prouvé. Si on a le temps : la **prime de mémoire**, mesurée en comparant une période avant et une période après la date limite de connaissances du modèle.

## 8. Démo (round 1 : 1:30 démo + 1:30 pitch, puis 1:30 de Q&A)

| Temps | Écran | Message |
| --- | --- | --- |
| 0-15 s | Notre agent v1 part en janvier 2024, l'horloge simulée défile, les appels Keenable s'affichent | « Le web exactement comme il était ce jour-là. » |
| 15-35 s | Courbe brute qui monte, courbe prouvée bien plus bas, tampons « FROM THE FUTURE » sur des décisions | « Il triche : il se souvient de la suite. » |
| 35-55 s | Diagnostic + 3 recommandations | « Voilà pourquoi il perd, et quoi changer. » |
| 55-75 s | v2 rejouée sur la période cachée : nouvelle courbe | « +X M$ sur une période qu'il n'avait jamais vue. » |
| 75-90 s | L'agent paie son run : 402 → achat → crédits qui baissent, certificat | « Les clients sont des agents. Ils paient à l'usage. » |

Secours : `DEMO_MODE=cached` avec des runs enregistrés pendant la journée.

## 9. Partage de l'équipe

| Module | Contenu |
| --- | --- |
| **M1 — Bac à sable temporel** | `lib/keenable` avec `as_of`, outils `search`/`fetch`/`now`/`submit_decision` (MCP + HTTP), journal complet des appels, filtrage de ce qui est postérieur à D, vérification des preuves |
| **M2 — Données, score, diagnostic** | Base succès/échecs, univers + cours, orchestrateur des jours simulés, courbes brute/prouvée, score, compteurs, diagnostic, recommandations, agent de démo v1/v2 sur Verda |
| **M3 — Argent et produit** | CREEM (402, crédits, réserver/ajuster, remboursement, idempotence, webhooks, certificat), API `runs`, UI du rapport (courbes, compteurs, diagnostic, comparaison v1/v2) |

## 10. Points de coupe

**Périmètre minimal, décidé d'avance (le risque n°1 est la taille du chantier) :**
- en démo, **seulement notre agent** (mode `demo`). Le mode HTTP pour l'agent d'un client reste un bouchon documenté ;
- **10 actifs sur 3 mois** simulés (période A), plus 1 à 2 mois cachés (période B) ;
- **3 catégories de diagnostic** d'abord : *mémoire, pas preuve*, *n'a jamais cherché*, *a lu et ignoré*. Les 2 autres seulement si le temps le permet ;
- l'écran qui compte : **les deux courbes (brute / prouvée) + les tampons « FROM THE FUTURE »**. Le soigner avant tout le reste de l'UI.

- **Dès maintenant** : obtenir l'activation de **Time Machine** (Keenable, `request_id` dans `doc-contexct-arctic`). Sans `fetch` daté, l'agent lit les pages d'aujourd'hui.
- **13:00** : un run de bout en bout (v1, 1 mois simulé, 5 actifs) avec courbe et compteurs. Sinon on réduit l'univers.
- **14:00** : diagnostic + v2. Si v2 ne bat pas v1 sur la période cachée, on montre la boucle **honnêtement** (sans chiffre inventé).
- **15:00** : gel. Enregistrement des runs de démo, vidéo, README.
- **Hors périmètre** : fine-tuning (bonus seulement si tout le reste marche), apprentissage par renforcement (présenté comme la suite : le bac à sable est déjà un environnement d'entraînement).

## 11. Risques

| Risque | Parade |
| --- | --- |
| Time Machine pas activé | Repli : `search` avec `acquired_before = D` (pages déjà vues à D). Mais `fetch` lit la page actuelle : on le dit et on limite l'agent aux extraits. Priorité : activation. |
| **Conditions d'utilisation Keenable** (interdisent de reconditionner leurs sorties en API pour des tiers) | Le client branche **sa propre clé Keenable** (BYOK) et on orchestre ; ou accord explicite de Keenable. À demander à George. |
| L'écart brut / prouvé ne prouve pas toute la triche | On le présente comme une borne, pas comme une mesure exacte |
| Sur-ajustement au passé | Période cachée + compte des tentatives (§3.4) |
| Pas de cours pour certains actifs | Score sans argent pour ces lignes |
| Un run est long (beaucoup d'appels) | Univers réduit, parallélisme borné, cache, runs de démo pré-enregistrés |
| « C'est juste un benchmark » | La démo montre la boucle complète v1 → diagnostic → v2 sur période cachée |

## 12. Note estimée (barème officiel)

Fourchette honnête **70-82** si la boucle v1 → v2 tourne en démo, plus basse si Time Machine reste bloqué. Le plus fort : intégration (Keenable au cœur, CREEM d'agent à agent) et démo. Le plus fragile : exécution technique dans le temps imparti.
