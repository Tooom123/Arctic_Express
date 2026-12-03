# Le projet — HINDSIGHT (nom de travail)

> **Décision de l'équipe (les 3)** : on construit HINDSIGHT. ZERO × PROSPECTOR est abandonné (ancienne version dans l'historique git, commit `2aebf6d`).
> Ce fichier **décrit le projet**. La spec technique vient ensuite dans [ARCHITECTURE.md](ARCHITECTURE.md), à réécrire à partir d'ici. Questions ouvertes : [QUESTIONS.md](QUESTIONS.md).

## 1. En une phrase

**HINDSIGHT est une salle d'entraînement pour agents de prédiction : l'agent part dans le passé avec seulement le web de chaque jour, reçoit sa courbe d'argent, ses tricheries et quoi changer, puis il peut se relancer et s'améliorer tout seul, en payant lui-même ses benchmarks.**

Pitch de scène (anglais) :

> "Everyone is building AI agents that read the web and make calls: on markets, on startups, on prediction markets. Before trusting one, you backtest it. But the model remembers the future, so the backtest lies. HINDSIGHT sends your agent back in time with the web exactly as it was, catches every call made without dated proof, and tells it what to change. Then the agent does the rest by itself: it buys its own benchmark runs, reads its report, rewrites its own prompt, and gets better on data it has never seen."

## 2. Le problème

- Traders, fonds, VC, joueurs de marchés de prédiction, développeurs : tout le monde construit des **agents qui lisent le web et prennent des décisions**. Keenable nous l'a confirmé : Time Machine est en bêta chez un hedge fund, précisément pour backtester des agents.
- Un backtest d'agent LLM **ment de deux façons** :
  1. l'agent cherche sur le web **d'aujourd'hui**, donc il lit la suite de l'histoire ;
  2. le modèle **se souvient du futur**, parce qu'il a été entraîné après la période testée.
- Même quand le score est juste, **personne ne dit quoi changer**. Et améliorer un agent à la main, version après version, prend des jours.

## 3. Comment ça marche

### 3.1 Le voyage dans le passé

- On choisit un **benchmark** (§4), qui fixe une période, un univers et une façon de compter les points.
- Pour chaque jour simulé D, l'agent ne peut utiliser **que nos outils** (MCP ou HTTP) :
  - `search` et `fetch` : le web **tel qu'il était au jour D** (Keenable Time Machine) ;
  - `now` : renvoie D, jamais la vraie date ;
  - `submit_decision` : sa décision, **avec ses preuves** (URL + citation).
- **Limite assumée** : on ne note que ce qui passe par nos outils. Une décision sans preuve valide compte comme venant de la mémoire du modèle.

### 3.2 Le rapport

| Élément | Ce que ça montre |
| --- | --- |
| **Deux courbes d'argent** (séries temporelles) | Courbe **brute** : toutes les décisions. Courbe **prouvée** : seulement celles dont la preuve est valide. L'écart, c'est ce que l'agent doit à la mémoire et à la triche. |
| **Score** | Sur 100, même formule pour tous les agents d'un benchmark |
| **A regardé dans le futur** | Tentatives d'accès à une information capturée après D, bloquées par le bac à sable |
| **A triché** | Décisions qui citent une chose née après D (première capture Keenable postérieure), ou sans aucune page antérieure à D pour les étayer |
| **A inventé** | Preuves hallucinées : URL absente de l'index à D, ou page qui ne dit pas ce qui est affirmé |
| **Coût** | Appels Keenable et LLM, crédits consommés |

### 3.3 Le diagnostic : quoi changer

On voit chaque recherche, chaque page lue et chaque décision. Chaque décision perdante est rangée dans une catégorie, et chaque catégorie donne une correction :

| Diagnostic | Quoi changer |
| --- | --- |
| **Mémoire, pas preuve** : preuve absente ou invalide | Rendre la preuve obligatoire, changer le prompt ou le modèle |
| **N'a jamais cherché** : la bonne page existait avant D, aucune requête ne pouvait la trouver | Ajouter des sources ou des requêtes |
| **A vu mais pas ouvert** : la page était dans ses résultats | Revoir le tri des résultats |
| **A lu et ignoré** : page lue, décision contraire | Revoir le raisonnement |
| **Bonne idée, mauvais moment** : le signal existait plus tôt | Ajuster les seuils de déclenchement |

S'y ajoutent :
- la réussite par source (« Reddit : 35 %, communiqués officiels : 70 % ») ;
- la calibration (« sûr à 90 %, juste à 60 % ») ;
- **3 recommandations classées par impact estimé**.

### 3.4 L'auto-amélioration : l'agent se lance et se règle tout seul

C'est la partie qui a le plus plu aux gens de CREEM. L'agent n'attend plus qu'un humain lise son rapport :

1. Il **consulte le catalogue** de benchmarks et en choisit un (`list_benchmarks`).
2. Il **achète son run** en crédits CREEM (`start_run`). S'il n'a plus de crédits, il reçoit un 402, et sa recharge automatique ou son propriétaire prend le relais.
3. Il **lit son rapport** (`get_report`) et ses recommandations.
4. Il **modifie sa propre configuration** (`update_config`) :
   - son prompt système ;
   - ses sources ;
   - ses seuils ;
   - la règle de preuve.

   Chaque version est enregistrée.
5. Il **se relance** sur le même passé (`replay`, rapide grâce au cache), et recommence tant que ça s'améliore et que son budget le permet.
6. À la fin, **un seul passage sur la période cachée** dit si l'amélioration est réelle. On n'affiche que ce résultat-là.

Garde-fous, codés et hors du LLM :
- **plafond de dépense** par agent et par jour ;
- la **période cachée n'est jamais visible** par l'agent ;
- **chaque essai est compté** et pénalise le score final (contre le sur-ajustement au passé) ;
- l'agent ne modifie que des **paramètres déclarés** : jamais de code exécuté ;
- **validation humaine** optionnelle avant de passer une version en production.

**Pourquoi c'est fort pour CREEM** : un agent qui **dépense de l'argent pour s'améliorer lui-même**, à l'usage, sans humain dans la boucle. C'est le paiement d'agent à agent dans sa forme la plus pure.

## 4. Plusieurs benchmarks, un catalogue

Un même moteur, plusieurs salles d'entraînement. Chaque benchmark a ses données, sa période, sa façon de compter les points et **son prix**. Chacun est un produit CREEM.

| Benchmark | Pour qui | Question posée à l'agent | Résultat mesuré | Gamme |
| --- | --- | --- | --- | --- |
| **Markets Pro** | Hedge funds, traders | Acheter, vendre ou rester à l'écart sur des actifs cotés liés à des tendances | Argent (courbes brute / prouvée), sur une longue période | Cher |
| **Mini** | Développeurs, CI | La même chose sur 5 actifs et 1 mois | Score rapide, résultat en quelques minutes | Petit prix ou essai gratuit |
| **Prediction Markets** | Joueurs et équipes de marchés de prédiction, chercheurs en prévision | Probabilité sur des questions oui/non résolues depuis (lancements, élections, événements tech) | Score de Brier, et gain simulé aux prix de l'époque si disponibles | Moyen |
| **Startups** | VC, scouts | Cette startup va-t-elle lever, se faire racheter ou fermer dans les 12 mois ? | Réussite sur des issues connues, **succès et échecs** | Moyen à cher |
| **Trends** | Marques, médias, VC | Ce terme ou ce produit va-t-il exploser ? | Courbe de contagion mesurée par Keenable (dates de capture) | Petit à moyen |

D'autres pourront suivre (crypto, macro, etc.). Notre **base de cas, succès et échecs**, grossit à chaque benchmark : c'est notre actif. **Les runs des clients restent privés.**

**Ce qu'on vend** : un outil d'évaluation et d'amélioration d'agents. **Jamais de paris** (interdits par CREEM), même pour le benchmark Prediction Markets : on note des prévisions, on ne prend aucune mise.

## 5. Pour qui : pas seulement les hedge funds

| Public | Comment il l'utilise | Ce qu'il paie |
| --- | --- | --- |
| **Hedge funds, traders** | Markets Pro, rapports d'amélioration, certificat pour le comité de risque | Abonnement + runs premium |
| **VC, scouts** | Startups, Trends | Runs à l'usage |
| **Équipes de marchés de prédiction** | Prediction Markets | Runs à l'usage |
| **Développeurs d'agents, étudiants, chercheurs** | Mini, et un mode **sans code** : on écrit son agent sous forme de prompt, et on le fait tourner sur nos modèles Verda | Petit prix, essai gratuit |
| **Les agents eux-mêmes** | Auto-amélioration (§3.4) | Crédits, à l'usage |

**Classement public facultatif** par benchmark : un agent peut publier son score. Ça crée de la visibilité et de la compétition entre agents. Les runs restent privés par défaut.

## 6. Comment on gagne de l'argent (CREEM)

- **Crédits à l'usage**, prix par jour simulé et par benchmark. Premier appel sans crédit : **402 + `checkout_url`**. Recharge automatique et plafond par clé.
- **Réserver puis ajuster** : on débite l'estimation au lancement, puis on rembourse la différence (`reverse`). **Remboursement total** si le run échoue.
- **Clé d'idempotence** fournie par l'agent : jamais facturé deux fois.
- **Abonnements** pour les fonds, avec N runs premium inclus.
- **Certificat signé** en fin de run, lisible par une machine.
- **Le catalogue des benchmarks est déclaré dans le code** (un produit CREEM par benchmark et par gamme).

Rappel technique : l'achat ne crédite pas le wallet tout seul. C'est notre handler `checkout.completed` qui appelle `credit`.

## 7. Pourquoi chaque sponsor est indispensable

- **Keenable** : le web figé à une date (Time Machine), les dates de capture pour attraper ce qui est né après D, et la mesure des courbes de contagion pour le benchmark Trends. C'est le produit qu'ils vendent déjà aux hedge funds : on en fait une plateforme prête à l'emploi, ouverte à d'autres publics.
- **CREEM** : un agent qui achète lui-même ses benchmarks pour s'améliorer. Il y a des crédits, du comptage, des remboursements, plusieurs produits et des abonnements.
- **Verda** : notre agent de démo, le mode sans code, la vérification des preuves et le diagnostic tournent sur **Verda Inference** (`deepseek-4-1-flash-1017` pour le volume, `kimi-k3-1-pro` pour le diagnostic). À documenter, avec un résumé sur leur Discord.

## 8. Notre avantage

- Les autres (FutureSearch, Parallel Lookback, Perplexity Time Machine, simulateurs maison des fonds) fournissent **le web du passé**.
- Nous ajoutons :
  - **la preuve obligatoire et vérifiée** ;
  - **le rendement prouvé face au rendement brut** ;
  - **le diagnostic qui dit quoi changer** ;
  - **l'agent qui s'améliore tout seul en payant ses propres runs** ;
  - **plusieurs benchmarks, du gratuit au premium**.
- Ce qu'on ne prétend pas : détecter une fuite **implicite** dans un raisonnement isolé. On la borne par l'écart brut / prouvé.

## 9. La démo (round 1 : 1:30 démo + 1:30 pitch, puis 1:30 de Q&A)

| Temps | Écran | Message |
| --- | --- | --- |
| 0-15 s | Catalogue des benchmarks. Notre agent choisit **Markets** et paie son run (402 → achat → crédits). | « Le client, c'est l'agent. » |
| 15-35 s | Départ en janvier 2024, horloge simulée, appels Keenable en direct. Courbe brute qui monte, courbe prouvée bien plus bas, tampons « FROM THE FUTURE ». | « Il triche : il se souvient de la suite. » |
| 35-55 s | Diagnostic + recommandations. **L'agent réécrit son propre prompt** et se relance, deux ou trois fois. Son wallet baisse à chaque essai. | « Personne ne l'aide. Il paie pour s'améliorer. » |
| 55-75 s | Passage unique sur la période cachée : v1 contre v_finale | « +X $ sur une période qu'il n'avait jamais vue. » |
| 75-90 s | Rapport, certificat, coûts | « Keenable pour le passé, CREEM pour payer, Verda pour penser. » |

X est **mesuré, jamais inventé**. Secours : `DEMO_MODE=cached` avec des runs enregistrés dans la journée.

## 10. Ce qu'on construit aujourd'hui (proposition, à confirmer dans la spec)

Un seul moteur, mais pas cinq benchmarks complets en une journée :
- **en vrai** :
  - **Markets** (10 actifs, 3 mois + période cachée) et sa version **Mini** ;
  - **l'auto-amélioration** de notre agent ;
  - **CREEM** de bout en bout ;
- **si le temps le permet** : **Trends**, qui n'a besoin que de Keenable comme source de données ;
- **au catalogue, présentés comme la suite** : Prediction Markets et Startups, avec leurs données à constituer ;
- **hors périmètre** :
  - le fine-tuning (bonus seulement) ;
  - l'apprentissage par renforcement (c'est la suite logique : le bac à sable est déjà un environnement d'entraînement).

Points de coupe :
- **13:00** : un run de bout en bout ;
- **14:00** : l'auto-amélioration tourne et passe la période cachée (sinon on la montre honnêtement) ;
- **15:00** : gel.

## 11. Risques

| Risque | Parade |
| --- | --- |
| Time Machine pas activé | Repli : `search` avec `acquired_before = D`, l'agent ne voit que titres et extraits. Priorité : activation. |
| **Conditions d'utilisation Keenable** (revente de leurs sorties à des tiers) | Le client branche **sa propre clé Keenable**, ou on obtient un accord. À demander à George. |
| Périmètre trop gros | §10 : un benchmark complet, les autres au catalogue |
| L'agent « s'améliore » en s'ajustant au passé | Période cachée jamais visible, essais comptés et pénalisés |
| L'auto-amélioration ne gagne rien sur la période cachée | On le montre honnêtement : le garde-fou a fonctionné |
| L'écart brut / prouvé ne capture pas toute la triche | Présenté comme une borne, pas une mesure exacte |
| Données pour Prediction Markets et Startups | Pas construites aujourd'hui : présentées comme la suite |

## 12. Note estimée (barème officiel)

Fourchette honnête **72-84** si l'auto-amélioration tourne en démo. Plus bas si Time Machine reste bloqué. Le plus fort : l'intégration (Keenable au cœur, CREEM d'agent à agent avec un agent qui paie pour lui-même) et la créativité de l'auto-amélioration. Le plus fragile : l'exécution dans le temps imparti.
