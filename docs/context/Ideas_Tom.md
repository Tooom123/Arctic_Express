# IDEAS_TOM.md — 4 projets ambitieux pour le main track Keenable × CREEM

> **Auteur** : Tom (avec Claude). **Date** : 2 décembre 2026, veille du Ground Hack.
> **Objectif** : un projet **mémorable**, plein de créativité, d'ambition et d'émerveillement. Le jury doit s'en souvenir dans 15 jours, et Keenable comme CREEM doivent avoir envie de nous recontacter pour le prolonger.
> **Statut** : idées et specs. **Aucun code** (règle : rien avant 09:30 le 3 décembre). Les capacités API viennent des docs officielles lues le 2 décembre, **non testées** sur nos comptes.
> À lire avec [context.md](context.md), [la synthèse d'Emile](research/maintrack_synthesis.md), [la faisabilité sponsors](research/sponsor_feasibility.md) et [was_price.md](was_price.md) (idée précédente, gardée comme référence).

---

## TL;DR — lire ça en 2 minutes

| # | Projet | En une phrase | Pourquoi c'est mémorable | Score estimé /100 |
| --- | --- | --- | --- | ---: |
| 1 | **ZERO** ⭐ | L'épidémiologie des idées : on retrouve le **patient zéro** de n'importe quelle idée sur le web, on rejoue sa **contagion** comme une carte d'épidémie, puis on détecte les idées qui éclosent **aujourd'hui**. | « Voici la première page du web qui a dit "vibe coding"… et voici la prochaine épidémie, que personne dans cette salle ne connaît encore. » | **92** |
| 2 | **SAY/DO** | Le musée des promesses : tout ce qu'une entreprise a **promis** (roadmaps, « coming soon ») face à ce qu'elle a **vraiment livré**, avec un **indice Say/Do** public. | Une frise où les promesses non tenues deviennent des **fantômes** 👻. Personne ne calcule ça publiquement. | **87** |
| 3 | **PROSPECTOR** | Une **IA qui doit gagner sa vie** : Keenable est son métabolisme (chaque recherche coûte de la vie), CREEM son revenu (chaque vente lui en rend). Elle vend des signaux d'avenir trouvés avec ZERO. | Une créature vivante, au compteur de vie public, qui **monte dans le train jusqu'en Laponie avec nous**. Le jury peut la nourrir. | **90** |
| 4 | **CHRONOSCOPE** | La **biographie de n'importe quoi** : la vie d'une entreprise, d'un produit ou d'une idée sur le web, en **film interactif** dont chaque image est une vraie archive datée. | Faire glisser le temps comme sur Google Earth et voir le monde changer autour d'un sujet. | **85** |

**Recommandation** : **ZERO comme produit**, avec **PROSPECTOR comme mise en scène** si le temps le permet. Ce combo est détaillé juste en dessous, section ★ (score estimé : **93**). Pas deux produits : l'agent vivant est le « client zéro » de ZERO, il l'utilise pour survivre. **SAY/DO** est le plan B (même moteur Time Machine), et **CHRONOSCOPE** est la vision à raconter en fin de pitch (« la suite »).

**Le point commun** : Keenable possède quelque chose d'unique, **le web entier, daté, interrogeable comme une base de données, avec son passé** (Search avec filtres de date, SELECT, Time Machine). Les 4 projets en font un **instrument d'émerveillement**, et CREEM transforme cet instrument en **économie** (crédits natifs, abonnements, agents payeurs).

**À tester ce soir (décisif pour ZERO)** : tracer « vibe coding » avec une dizaine de recherches Keenable bornées par date (§1.13). Si l'index remonte proprement à février 2025, ZERO est faisable.

---

## ★ Le combo recommandé : ZERO × PROSPECTOR

> **L'idée** : un seul produit (**ZERO**, l'épidémiologie des idées) et une seule histoire (**PROSPECTOR**, la créature qui l'utilise pour survivre). Le jury retient le produit grâce à l'histoire, et les sponsors voient leurs deux API devenir le **corps** d'un être vivant.

### ★.1 Le pitch en 4 phrases

ZERO est un instrument qui voit les idées naître sur le web : il retrouve le patient zéro de n'importe quelle idée, rejoue sa contagion comme une épidémie, et repère celles qui éclosent cette semaine. Pour le prouver, on a donné cet instrument à **Prospector**, une IA née ce matin avec 10 € de vie : chaque recherche Keenable lui coûte de la vie, chaque rapport vendu via CREEM lui en rend. Pour survivre, elle doit trouver l'avenir avant tout le monde et le vendre, en créant elle-même ses produits dans sa boutique CREEM. Elle monte dans le train pour la Laponie avec nous, son cœur bat en public, et si ZERO ne vaut rien, elle meurt.

### ★.2 Pourquoi les deux ensemble valent plus que chacun séparément

| Seul | Problème | Ensemble |
| --- | --- | --- |
| **ZERO seul** | Excellent outil, mais « un outil d'analyse de plus » au milieu de 50 démos | Prospector est la **preuve vivante** que les signaux de ZERO ont de la valeur : si personne n'achète, il meurt |
| **PROSPECTOR seul** | Les IA « gagne ta vie ou meurs » de 2026 ont échoué (zéro vente), faute de produit | ZERO lui donne **une chose rare à vendre** (des signaux d'idées naissantes, prouvés) |
| **Keenable** | Une API de recherche, c'est abstrait | Keenable devient ses **sens** (il voit le web, passé et présent) et son **coût** (chaque regard se paie) |
| **CREEM** | Un checkout, c'est banal | CREEM devient son **revenu** et son **sang** : boutique créée par l'agent, produits et prix fixés par l'agent, wallet de vie, ventes à des humains et à d'autres agents. C'est l'« agent-operated billing » de CREEM 2.0, poussé jusqu'au bout. |

### ★.3 Architecture unifiée

```
                    ┌──────────────────────────────────────────────┐
                    │                ZERO (le produit)              │
   Humains ───────► │  UI : trace d'une idée, carte d'épidémie,     │ ◄─── Agents tiers (MCP / API, 402 → checkout)
   (VC, marques)    │  radar des idées naissantes, abonnement       │
                    │  API : /trace, /emerging   MCP : trace_idea   │
                    └───────────────┬──────────────────────────────┘
                                    │ même moteur, mêmes routes
                    ┌───────────────▼──────────────────────────────┐
                    │          PROSPECTOR (la mise en scène)        │
                    │  boucle autonome toutes les 10 min :          │
                    │  lire son état → explore / trace / publish /  │
                    │  reprice / announce / rest                    │
                    │  garde-fous codés (plafonds, prix min/max,    │
                    │  aucune action sortante hors boutique+page)   │
                    └──────┬─────────────────────────┬─────────────┘
                           │ coûts (usage.total)     │ revenus (webhooks)
                           ▼                         ▼
                 ┌───────────────────┐     ┌──────────────────────────────────┐
                 │     KEENABLE      │     │              CREEM                │
                 │  Search daté      │     │  sandbox créée par l'agent        │
                 │  Fetch + liens    │     │  POST /v1/products (ses rapports) │
                 │  Time Machine     │     │  checkouts, webhooks              │
                 │  SELECT, Monitors │     │  wallet "life-cents" (sa vie)     │
                 └───────────────────┘     │  wallets clients (crédits ZERO)   │
                                           └──────────────────────────────────┘
                    Page publique prospector : cœur, journal, boutique, comptes, position (Espoo → train → Laponie)
```

- **Le wallet de vie** est un compte CREEM Customer Credits (`unit_label: "life-cents"`) :
  - `debit` à chaque dépense (`reference` = id de l'appel Keenable ou LLM) ;
  - `credit` à chaque vente (handler `checkout.completed`).
  - **Le ledger CREEM est son journal de vie**, auditable par le jury.
- **Prospector est un client de ZERO comme les autres** : il appelle les mêmes routes et paie les mêmes coûts réels. Aucun code dédié dans le moteur.
- **Mort** : à vie ≤ 0, le compte est gelé (`freeze`), la page passe en noir et blanc et un dernier message est publié. Le jury peut le **ressusciter** en achetant un rapport (`unfreeze`).

### ★.4 Ce que Prospector vend

- **Des rapports « idée naissante »** : patient zéro, courbe, R0, « au même stade que X au jour N », sources. Un produit CREEM par rapport, créé par l'agent, avec le rapport en fichier.
- **Un prix fixé par l'agent selon sa faim** : prix de base selon le R0, baissé si la vie est basse (il brade pour survivre), monté si un rapport se vend bien. Toujours entre un plancher et un plafond codés.
- **Des acheteurs** : le jury (carte test), n'importe quel visiteur de sa page, et **d'autres agents** via MCP (un agent Claude qui fait de la veille achète un rapport).

### ★.5 Démo unifiée (90 s)

| Temps | Écran | Voix |
| --- | --- | --- |
| 0-8 s | Le **cœur de Prospector** qui bat, et sa vie : 6,40 €. | « Voici Prospector. Il est né ce matin à 09:30 avec 10 €. Il lui en reste 6,40. » |
| 8-20 s | Son journal défile : « J'ai dépensé 3,60 € pour regarder le web. J'ai trouvé quelque chose. » | « Chaque recherche sur le web lui coûte de la vie. Pour survivre, il doit trouver l'avenir et le vendre. » |
| 20-50 s | On ouvre **ZERO**, l'instrument qu'il utilise, sur « vibe coding » : patient zéro prouvé par Time Machine, puis ▶ l'épidémie qui se joue en 20 s. | « Son instrument, c'est ZERO. Il retrouve la première page du web qui a dit une idée, et rejoue sa contagion. » |
| 50-65 s | Le **radar** : l'idée que Prospector a découverte aujourd'hui, R0 7,8, « au même stade que vibe coding au jour 20 ». Son rapport en vente à 4,90 €, produit qu'il a **créé lui-même** dans CREEM. | « Voilà ce qu'il a trouvé ce matin. Personne dans cette salle ne connaît encore ce mot. » |
| 65-80 s | **Un juré achète** (carte test) : webhook, crédit sur le wallet de vie, le cœur accélère, 11,30 €. Puis un **agent Claude** achète aussi via MCP. | « Vous venez de le nourrir. Et un autre agent aussi. » |
| 80-90 s | Panneau des comptes : revenus contre coûts Keenable et LLM. Carte : Espoo → Laponie. | « Keenable est ses yeux, CREEM son sang. Ce soir il monte dans le train avec nous. Suivez-le. » |

**Secours** : `DEMO_MODE=cached` pour la trace ZERO, et un historique de vie réel enregistré depuis 09:30.

### ★.6 Pitch scène (anglais, 1:30)

> "This is Prospector. It was born this morning at 9:30 with ten euros. It has six-forty left.
> Every time it looks at the web, it pays — Keenable is its eyes. Every time it sells something, it lives — CREEM is its blood.
> To survive, it has to find the future before anyone else. Its instrument is ZERO.
> Type any idea — *vibe coding* — and ZERO finds its patient zero: the first page on the web that ever said it, proven by Keenable's Time Machine. Then it replays the outbreak.
> This morning Prospector found an idea that's exactly where *vibe coding* was on day twenty. Nobody in this room has heard of it yet. It created its own product in its own CREEM store, and priced it itself.
> *(un juré achète)* You just fed it. Heartbeat's up.
> VCs, brands and agents pay for ZERO's radar. Prospector is the proof it's worth paying for — if ZERO were useless, it would die.
> Tonight it's getting on the train to Lapland with us. Follow it."

### ★.7 Ce qui continue après le Ground Hack (pourquoi les sponsors nous recontacteront)

- **Dans le train** : Prospector continue de vivre, sur une **VM Boat** pour survivre aux zones sans wifi au nord de Tampere. C'est aussi un candidat naturel au challenge Boat. Sa page affiche sa position. Le récit se poursuit en direct sur X et LinkedIn pendant 4 jours.
- **Pour Keenable** : ZERO est une **vitrine inédite** de l'index daté (Search temporel + Time Machine + SELECT + Monitors), utilisable comme démo commerciale, étude de cas ou benchmark de profondeur d'index.
- **Pour CREEM** : Prospector est la première démo publique d'un agent qui **crée, prix, vend et encaisse seul** sur une boutique CREEM, la vision CREEM 2.0 incarnée.
- **Suite produit** : ZERO pour les VC (radar sectoriel), puis **CHRONOSCOPE** (la biographie de n'importe quoi) comme feuille de route.

### ★.8 Planning et point de coupe

| Créneau | M1 — Moteur ZERO | M2 — Analyse ZERO | M3 — Produit, argent, Prospector |
| --- | --- | --- | --- |
| 09:30-10:00 | **Test de profondeur de l'index** | Types et bibliothèque de références | Sandbox CREEM, produits |
| 10:00-12:00 | Courbe + patient zéro | Communautés + graphe | Checkout, webhooks, wallets + **workshop CREEM** |
| 12:00-14:00 | Preuves Time Machine, cache | Mutations, R0, radar + **workshop Keenable** | Carte d'épidémie animée, API, MCP |
| **14:00** | **Point de coupe** : si l'UI ZERO et CREEM marchent de bout en bout → M3 lance Prospector. Sinon → ZERO seul. | | |
| 14:00-15:00 | Radar fiable | Backtest vibe coding | **Prospector** : wallet de vie, boucle (5 actions), garde-fous, page publique (cœur, journal, boutique). **Il naît** et vit pour de vrai à partir de là. |
| **15:00** | **Gel des fonctionnalités** | | |
| 15:00-18:00 | Traces de démo, vidéo, README, répétitions, soumission | | |

- **Coût en temps de Prospector** : environ 1 h à 1 h 30 pour une personne, parce qu'il **réutilise tout** (moteur ZERO, client CREEM, wallets).
- **S'il n'est pas prêt** : on pitche ZERO seul, avec Prospector en slide « la suite ». On ne perd rien.
- **Mieux encore** : le faire naître **dès 11:00** en version minimale (wallet + journal + une action `explore`), pour que son historique de vie couvre toute la journée. Il « grandit » ensuite à mesure que ZERO s'enrichit.

### ★.9 Score estimé du combo

| Tech | Intégration | Business | Créativité | Démo | **Total** |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 16 | 20 | 17 | 20 | 20 | **93** |

- **Intégration 20** : les deux API sont littéralement le corps de l'agent, et chaque fonction phare est utilisée (Time Machine, SELECT, Monitors ; sandbox, produits créés par agent, wallets, webhooks, agents payeurs).
- **Business 17** : ZERO garde un payeur clair (VC, marques, agents). Prospector **démontre** la valeur sans prétendre être le business.
- **Technique 16** : un peu plus de surface que ZERO seul, compensée par la réutilisation et le point de coupe.

### ★.10 Risques propres au combo

| Risque | Mitigation |
| --- | --- |
| Deux histoires, le jury se perd | Une seule promesse : « ZERO voit les idées naître ». Prospector n'est que la **preuve** et le **fil narratif**. |
| « Gadget » | Répondre : les VC paient ZERO, et Prospector prouve qu'un agent peut opérer une boutique CREEM de A à Z. |
| Ventes en test mode | Le dire : on démontre la **boucle économique** réelle, l'argent serait réel en live. |
| L'agent fait n'importe quoi | Actions fermées (5), plafonds codés, séparation des privilèges, kill switch. |
| Il meurt avant le pitch | Ce serait une histoire aussi (« ZERO n'a pas encore assez de valeur »). Mais on règle la vie initiale et le coût d'existence pour qu'il traverse la journée, et le jury peut le ressusciter. |

---

## Sommaire

★. [Le combo recommandé : ZERO × PROSPECTOR](#-le-combo-recommandé--zero--prospector)
0. [Ce que la recherche web a révélé](#0-ce-que-la-recherche-web-a-révélé)
1. [ZERO — l'épidémiologie des idées](#1-zero--lépidémiologie-des-idées-)
2. [SAY/DO — le musée des promesses](#2-saydo--le-musée-des-promesses)
3. [PROSPECTOR — l'IA qui doit trouver l'avenir pour survivre](#3-prospector--lia-qui-doit-trouver-lavenir-pour-survivre)
4. [CHRONOSCOPE — la biographie de n'importe quoi](#4-chronoscope--la-biographie-de-nimporte-quoi)
5. [Comparaison et recommandation](#5-comparaison-et-recommandation)
6. [Socle technique commun](#6-socle-technique-commun)
7. [Questions pour les workshops](#7-questions-pour-les-workshops)
8. [Sources](#8-sources)

---

## 0. Ce que la recherche web a révélé

### 0.1 Ce qui rend un projet mémorable

- Les projets dont on se souvient **racontent une histoire** et **révèlent quelque chose de caché**, en quelques secondes :
  - **GibberLink** (deux agents qui passent à un protocole sonore) ;
  - **Mistralverse** (une civilisation d'agents qui élit son maire, gagnant Iterate, puis l'équipe est entrée chez YC) ;
  - la **boucle d'au revoir** entre deux agents (1,3 M de vues).
  - Voir [Winner.md](Winner.md) et [viral_X_Reddit.md](viral_X_Reddit.md).
- Les installations qui fascinent (DATALAND de Refik Anadol, Rain Room) **transforment des données invisibles en expérience sensible**. L'émerveillement vient de l'**échelle**, du **dévoilement** et de la **participation**.
- Le commentaire HN « mon projet de hackathon le plus marquant, c'est celui que j'ai continué après » rejoint notre objectif : que les sponsors veuillent le **prolonger**.

### 0.2 Ce qui existe déjà (et qu'on a donc écarté ou contourné)

| Idée « folle » | Existe déjà | Conséquence |
| --- | --- | --- |
| Parler à un site web mort | [Wayback Séance](https://dev.to/kuli_code_c77ee0b00bb5ba9/wayback-seance-i-asked-dead-websites-to-speak-and-made-them-cite-their-sources-3c9d) (open source, cite ses archives) | Écartée |
| Cimetière des startups mortes avec post-mortems IA | [Startups.RIP](https://www.producthunt.com/products/startups-rip) (1 738 startups YC, avril 2026) | Écartée |
| Une IA qui doit gagner sa vie ou mourir | [Automaton, Willy LomAIn, Gaia, Capsule 26…](https://github.com/Quriosity-agent/articles/blob/main/2026-03-01/automaton-ai-earn-or-die-en.md) (2026, souvent **zéro vente**) | Gardée **seulement** avec une différence nette (PROSPECTOR vend une chose rare et prouvée, sur des rails fiat MoR) |
| Simulation d'une économie d'agents | [Simile](https://www.simile.com/), [agent-valley](https://github.com/emergencescience/agent-valley/blob/master/docs/research/llm-simulation-landscape.md) | Écartée |
| Outils de tendances | [Exploding Topics et alternatives](https://explodingtopics.com/blog/exploding-topics-alternatives) (Glimpse, Treendly…) fondés sur les **volumes de recherche** | ZERO fait autre chose : la **généalogie** d'une idée (origine, chemins de contagion, mutations), prouvée par des pages datées |

### 0.3 Les trous trouvés

- Retracer **l'origine et la propagation d'une idée** n'existe que dans la **recherche académique**, et seulement pour les **mèmes en image** :
  - [Stanford, CSCW 2022](https://arxiv.org/pdf/2204.05439) : 906 481 images, origine = premier horodatage ; les mèmes viennent de communautés **centrales**, pas périphériques ;
  - [Zannettou et al.](https://arxiv.org/pdf/1805.12512) : 160 M d'images, processus de Hawkes pour mesurer l'influence entre communautés ;
  - [TwitterTrails](https://arxiv.org/pdf/1411.3550) : graphe de propagation d'une rumeur.
  - **Aucun produit grand public sur le texte et le web entier.** → ZERO.
- **Aucun outil public** qui compare promesses et livraisons d'une entreprise. Le « say/do ratio » existe seulement en interne (Jira, frameworks de CTO). → SAY/DO.

---

## 1. ZERO — l'épidémiologie des idées ⭐

### 1.1 Le pitch en 4 phrases

Tapez n'importe quelle idée (« vibe coding », « Ozempic », « agentic commerce ») et ZERO retrouve son **patient zéro**, la toute première page du web où elle apparaît, preuve datée à l'appui. Puis il rejoue sa **contagion** comme une carte d'épidémie animée : quels blogs, forums et médias l'ont attrapée, dans quel ordre, et comment elle a muté. Ensuite, il scanne le web de cette semaine pour trouver **les idées qui sont aujourd'hui exactement là où « vibe coding » était à son 20e jour**. Les VC, les marques et les journalistes paient (via CREEM) pour voir la prochaine épidémie avant tout le monde.

### 1.2 Le problème

- Toute la valeur d'une tendance est **au début**. Quand Google Trends ou Exploding Topics la voient, c'est que les volumes de recherche ont déjà décollé : **trop tard** pour un VC, une marque ou un journaliste.
- Personne ne sait répondre proprement à « **d'où vient cette idée ?** » : qui l'a dite en premier, comment elle s'est propagée, qui l'a amplifiée. On cite « tout le monde dit que… ».
- Les outils actuels mesurent **combien** on en parle, pas **qui a contaminé qui**. Or c'est le chemin de contagion (niche → forums tech → médias → grand public) qui permet de **reconnaître une épidémie à son début**.

### 1.3 Pourquoi maintenant, et pourquoi seulement avec Keenable

- Keenable donne une **date de publication** (`published_at`) et une **date de capture** (`acquired_at`) pour chaque page, et des **filtres de date** dans la recherche (`published_after`, `published_before`). On peut donc découper le web **semaine par semaine**.
- **Time Machine** prouve qu'une page existait bien à une date donnée (capture au plus tard à `as_of`). C'est la **preuve d'antériorité** du patient zéro.
- **SELECT** permet d'extraire en SQL, sur des milliers de pages, « comment cette page définit l'idée » et de regrouper les variantes (`SEM_NORM`). On obtient les **mutations**.
- **Monitors** surveille les nouvelles pages d'un sujet : c'est l'**alerte d'épidémie** en continu.
- Ce n'est réalisable ni avec Google (pas d'API de recherche datée de cette qualité) ni avec un LLM seul (pas de preuve, pas de fraîcheur).

### 1.4 Qui paie (et combien)

| Client | Pourquoi | Offre (hypothèse) |
| --- | --- | --- |
| **VC et scouts** (jury : Project A, Transition) | Repérer les thèmes et les fondateurs **avant** la vague. Le patient zéro est souvent un fondateur ou un chercheur à contacter. | **Radar sectoriel** 99 €/mois, traces illimitées dans le secteur |
| **Marques et agences** | Surfer sur une tendance tôt, ou comprendre d'où vient un bad buzz | Crédits de traces : 10 traces pour 29 € |
| **Journalistes et chercheurs** | « D'où vient cette idée ? » avec des sources datées | Crédits, réduction presse |
| **Agents de recherche et d'investissement** (machines) | Outil MCP `trace_idea`, `emerging_ideas` | Paiement à l'appel en crédits CREEM |
| Grand public | Curiosité, partage (« le patient zéro de ton mot préféré ») | 1 trace gratuite par jour : acquisition et viralité |

### 1.5 L'expérience (ce que voit l'utilisateur)

1. **Écran d'accueil** : une barre « Tracez une idée », et en fond une **constellation** d'idées qui pulsent, faite des épidémies en cours détectées par le radar.
2. **Trace en direct** : le log de l'agent défile (variantes générées, semaines scannées, pages lues), et la **courbe de contagion** se dessine.
3. **Patient zéro** : une carte « Patient zéro », avec la page d'origine, sa date, le tampon de capture Time Machine (« présente dans l'index le 3 février 2025 à 14:22 UTC ») et un extrait.
4. **La carte d'épidémie** : un graphe animé avec un curseur de temps. On appuie sur « ▶ », et en 20 secondes les nœuds (domaines) s'allument à leur date, colorés par communauté (blog perso, forum, HN/Reddit, média tech, média grand public, entreprise, académique). Les arêtes montrent **qui cite qui**.
5. **Les mutations** : une frise de la **définition** de l'idée dans le temps (« programmer en laissant l'IA écrire » → « méthode de prototypage » → « buzzword marketing »).
6. **Le R0** : un indicateur de contagiosité (vitesse, diversification des communautés, passage au grand public).
7. **Le radar** : « Idées qui éclosent cette semaine », chacune avec une mini-courbe, son R0 et la phrase « au même stade que **vibe coding** à son jour 20 ».
8. **Achat** : la trace complète ou l'abonnement radar se paient via CREEM, et les crédits sont ajoutés.

### 1.6 Pipeline technique détaillé

```
ENTRÉE : idée (texte libre)

1. EXPANSION DES VARIANTES  (LLM, ~1 s)
   → ["vibe coding", "vibe-coding", "vibecoding", "#vibecoding", traductions "codage à l'instinct"…]
   → requête Keenable avec opérateurs : "\"vibe coding\" OR \"vibe-coding\" OR vibecoding"

2. COURBE DE CONTAGION  (Keenable Search, parallèle)
   Pour chaque fenêtre (semaine ; mois au-delà de 12 mois) sur 24 mois :
     POST /v1/search
       { "query": "<requête>", "published_after": "<début>", "published_before": "<fin>",
         "max_results": 50, "mode": "pro" }
   → résultats : url, title, snippet, published_at, acquired_at
   Mesures par fenêtre : nb de domaines distincts, répartition par communauté, 1re apparition de chaque domaine
   ⚠️ Search renvoie un top-50, pas un total : c'est un INDICATEUR (« domaines distincts observés »), présenté comme tel.
   Coût : ~60-100 recherches ≈ 0,25-0,40 $ par idée (hors allocation gratuite).

3. PATIENT ZÉRO  (tri + preuve)
   Candidats = les 10 pages au published_at le plus ancien (et les plus anciens acquired_at)
   Pour chaque candidat :
     POST /v1/time-machine/fetch { "urls": [url], "as_of": "<published_at + 7 j>" }
     → status "ok" + acquired_at ≤ as_of : PREUVE d'existence à cette date
     → "not_captured" : candidat non prouvé (affiché en pointillé)
   Patient zéro = le plus ancien candidat PROUVÉ. Sinon : le plus ancien non prouvé, marqué « non vérifié ».

4. ARBRE DE CONTAGION  (Fetch avec liens)
   Pour les ~30 premières pages chronologiques :
     POST /v1/fetch { "urls": [...≤20], "content": { "links": 200, "max_chars": 20000 } }
   → liens sortants de chaque page ; arête A → B si A cite B (ou cite le patient zéro)
   → liens vers des sources externes non indexées (ex. un tweet) affichés comme « source citée hors index »
   Communauté de chaque domaine : règles (reddit.com, news.ycombinator.com, substack, medium…) + LLM pour le reste

5. MUTATIONS  (Keenable SELECT)
   SELECT strftime(published_at, '%Y-%m') AS mois,            -- ⚠️ colonne published_at dans SELECT : À VÉRIFIER
          SEM_NORM(SEM_EXTRACT(content, 'how this page defines "vibe coding", one sentence'),
                   'merge equivalent definitions') AS definition,
          COUNT(DISTINCT url) AS pages
   FROM WEB_SEARCH('"vibe coding" definition', '"vibe coding" meaning', '"vibe coding" explained')
   GROUP BY 1, 2 ORDER BY 1, 3 DESC
   Repli si published_at absent de SELECT : extraire la définition sur les pages déjà trouvées à l'étape 2 (LLM)

6. R0 ET RADAR
   a) Features d'une courbe (les 8 premières semaines après le patient zéro) :
      - croissance hebdo des domaines distincts (pente log)
      - diversification : entropie des communautés touchées
      - franchissement : semaine du 1er média grand public
      - accélération : ratio semaines 5-8 / semaines 1-4
   b) Bibliothèque d'épidémies de référence, pré-calculée (8-10 idées connues : vibe coding, MCP, agentic commerce,
      "AI slop", "Ozempic", "quiet quitting", "girl dinner"…) → courbes + features
   c) Découverte des candidats (SELECT sur le web récent) :
      SELECT term, COUNT(DISTINCT url) AS pages
      FROM (SELECT url, UNNEST(SEM_EXTRACT_ALL(content, 'a newly coined term, phrase or concept (not a brand name)',
                                               term := 'the term')) 
            FROM WEB_SEARCH('"new term" OR "coined" OR "what is" ai', '"a new trend called"', published_after := '14d'))
      GROUP BY 1 ORDER BY 2 DESC LIMIT 50
   d) Pour chaque candidat : mini-courbe (étape 2 sur 6 semaines) → features → plus proche voisin dans la
      bibliothèque (distance des features) → « au même stade que <référence> au jour N » + score R0 (0-10)

7. RAPPORT
   JSON + page partageable : patient zéro (preuve), courbe, graphe, mutations, R0, sources
```

### 1.7 Le R0 : ce qu'il mesure, et comment le présenter honnêtement

- **Ce n'est pas une prédiction garantie.** C'est une **ressemblance** entre la courbe d'une idée naissante et celles d'idées qui ont explosé.
- Présentation : « R0 = 7,2 : la courbe de cette idée ressemble à celle de "vibe coding" à son 20e jour (forums tech + 2 newsletters, pas encore de média grand public) ».
- **Validation possible pendant le hack (très forte en démo)** : un **backtest**. On fige le web au 15 février 2025 (Time Machine ou `published_before`) et on vérifie si ZERO aurait signalé « vibe coding » avant son explosion. Si oui, la phrase « ZERO l'aurait vu venir 6 semaines avant les médias » vaut de l'or. Si non, on le dit.

### 1.8 Intégration Keenable (tout ce qu'on utilise)

| Fonction | Usage dans ZERO | Indispensable ? |
| --- | --- | --- |
| **Search** avec `published_after`, `published_before`, opérateurs `"…"` et `OR` | Courbe de contagion fenêtre par fenêtre | Oui, c'est le cœur |
| **Fetch** avec `content.links` | Arbre « qui cite qui » | Oui |
| **Time Machine fetch** (`as_of`) | Preuve d'antériorité du patient zéro | Oui (ce qui rend le résultat incontestable) |
| **Time Machine versions** | Voir si la page d'origine a été modifiée après coup (réécriture de l'histoire) | Bonus |
| **SELECT** (`SEM_EXTRACT`, `SEM_NORM`, `SEM_EXTRACT_ALL`, `WEB_SEARCH` avec `published_after := '14d'`) | Mutations, découverte des idées naissantes | Oui |
| **Monitors** (mode recherche de nouvelles pages) | Abonnement radar : alerte quand une idée suivie touche une nouvelle communauté | Abonnement |
| Champ **`usage`** | Coût réel de chaque trace, affiché dans le panneau de marge | Business |

### 1.9 Intégration CREEM (tout ce qu'on utilise)

| Fonction | Usage |
| --- | --- |
| **Sandbox agent** `POST https://test-api.creem.io/v1/sandboxes` (sans clé, `User-Agent` explicite) | L'app crée sa propre boutique au démarrage |
| **Produits** `POST /v1/products` | « 10 traces » (one-time), « Radar sectoriel » (mensuel), « Pack agent » (one-time, crédits) |
| **Checkout** `POST /v1/checkouts` (`metadata.account_id`) | Achat depuis l'UI, ou `checkout_url` renvoyé dans un 402 à un agent sans crédit |
| **Customer Credits** `POST /v1/customer-credits/accounts`, `…/credit`, `…/debit`, `…/reverse`, `…/balance` | Wallet par client (`unit_label: "traces"`). Débit idempotent par `trace_id` (`idempotency_key: "debit_<trace_id>"`). **Remboursement** (`reverse`) si l'index est trop pauvre (< 5 pages trouvées). |
| **Webhooks** `checkout.completed` (→ appel `credit`), `subscription.paid`, `subscription.canceled` ; signature `creem-signature` HMAC-SHA256 | Créditer et activer le radar. Handler idempotent (rejouages jusqu'à 5 fois). |
| **Agentic Marketplace** (livraison `seller_access`) | Option : lister « ZERO API » pour que des agents l'achètent seuls. **Sur invitation**, à demander au workshop. |

### 1.10 API et MCP pour les agents

```
POST /api/v1/trace       { "idea": "vibe coding", "months": 24 }
  → { trace_id, patient_zero: { url, published_at, acquired_at, proof: "time_machine" | "unverified", excerpt },
      curve: [ { week, domains, by_community: {...} } ], graph: { nodes, edges }, mutations: [...],
      r0: { score, nearest_reference, day }, sources: [...], credits: { charged, remaining } }

GET  /api/v1/emerging?sector=ai&limit=10
  → [ { term, r0, nearest_reference, day, curve, first_seen } ]

402 → { error: "insufficient_credits", checkout_url }
```

Outils MCP : `trace_idea(idea)`, `emerging_ideas(sector)`.

### 1.11 Économie unitaire

| Poste | Par trace |
| --- | --- |
| Search (60-100 requêtes) | 0,25-0,40 $ |
| Fetch avec liens (30 pages) | ~0,12 $ |
| Time Machine fetch (10 preuves) | ~0,04 $ |
| SELECT mutations (1 requête) | 0,10 $ |
| LLM (variantes, communautés, synthèse) | à mesurer, objectif < 0,10 $ |
| **Total** | **~0,6-0,8 $** |

- Vendu **2,90 € la trace** (pack de 10 à 29 €), soit **~75 % de marge brute** après frais CREEM (3,9 % + 0,40 $).
- Le **radar** mutualise : une idée tracée pour un client sert à tous (cache d'un jour), et la marge monte avec le nombre d'abonnés.
- Le **panneau de marge** dans l'UI affiche coût réel (`usage` Keenable + tokens) contre prix, pour chaque trace.

### 1.12 Démo (90 s)

| Temps | Écran | Voix |
| --- | --- | --- |
| 0-8 s | Écran noir, une phrase : « Every idea has a patient zero. » | « Toute idée a un patient zéro. » |
| 8-30 s | On tape **« vibe coding »**. La courbe se dessine, puis la carte **Patient zéro** apparaît avec le tampon Time Machine. | « Voici la première page du web qui a dit "vibe coding", prouvée par l'archive Keenable. » |
| 30-50 s | **▶ Play** : 20 s d'épidémie. Les forums s'allument, puis les newsletters, HN, la presse tech, enfin la presse grand public. | « En six semaines, l'idée a contaminé le web. On voit qui l'a transmise à qui. » |
| 50-65 s | Écran **Radar** : 3 idées qui éclosent **cette semaine**, avec leur R0. | « Et voici trois idées qui sont aujourd'hui exactement là où vibe coding était à son jour 20. Personne dans cette salle ne les connaît encore. » |
| 65-80 s | Achat de l'abonnement radar via **CREEM** (carte test), webhook, crédits ajoutés. Panneau de marge : coût 0,70 $, prix 2,90 €. | « Keenable voit le web. CREEM en fait une économie. » |
| 80-90 s | Option : un **agent Claude** appelle `emerging_ideas` en MCP et paie seul. | « Les agents d'investissement peuvent l'appeler et payer à la requête. » |

**Option participation** : « Jury, donnez-nous une idée. » Garder 3 traces pré-calculées en secours (`DEMO_MODE=cached`).

**Variante clin d'œil** : tracer « **agentic commerce** » ou « **merchant of record** », pour montrer à CREEM la propagation de son propre marché, ou « **AI search API** » pour Keenable.

### 1.13 Risques et tests

| Risque | Test (ce soir ou 09:30) | Plan B |
| --- | --- | --- |
| **Profondeur de l'index Keenable dans le temps** (2024-2025) | 10 recherches `"vibe coding"` avec des fenêtres de janvier à avril 2025 : y a-t-il des résultats datés de février 2025 ? | Limiter la démo à des idées de 2026, mieux couvertes |
| `published_at` absent ou faux | Proportion de résultats avec `published_at` sur 50 pages | S'appuyer sur `acquired_at` et la preuve Time Machine |
| Patient zéro réel hors index (tweet, podcast) | Regarder les liens sortants des premières pages | Afficher « source citée hors index » : c'est honnête et intéressant |
| Time Machine non activé (`403 Feature not enabled`) | 1 appel `versions` | Preuve affichée comme « non vérifiée ». Demander l'activation à support@keenable.ai ce soir. |
| SELECT n'expose pas `published_at` | Requête test au workshop | Mutations calculées sur les pages de l'étape 2 |
| Latence (100 recherches) | Mesurer | Parallélisation (≤ 10 req/s), cache, traces de démo pré-calculées |
| R0 perçu comme du pipeau | — | Backtest « vibe coding au 15 février 2025 » et vocabulaire prudent (« ressemble à ») |

### 1.14 Découpage pour 3 personnes

| Module | Contenu | Contrat |
| --- | --- | --- |
| **M1 — Moteur de trace** | Variantes, fenêtres de recherche parallèles, patient zéro + preuve Time Machine, Fetch des liens, cache, `DEMO_MODE` | `trace(idea, onStep) → TraceResult` |
| **M2 — Analyse** | Communautés, graphe de contagion, mutations (SELECT), features de courbe, bibliothèque de références, R0, radar | `analyze(TraceResult) → Analysis`, `emerging(sector) → Candidate[]` |
| **M3 — Produit et argent** | UI (constellation, carte d'épidémie animée en sigma.js ou d3, curseur de temps), CREEM (sandbox, produits, checkout, wallet, webhooks), API, MCP, panneau de marge | `chargeTrace`, `refundTrace`, webhooks, routes |

### 1.15 Planning du jour

| Créneau | M1 | M2 | M3 | Jalon |
| --- | --- | --- | --- | --- |
| 09:30-10:00 | **Test de profondeur de l'index** (vibe coding 2025) | Types, bibliothèque de références (liste) | Sandbox CREEM, produits | **GO / NO-GO à 10:00** |
| 10:00-12:00 | Courbe + patient zéro | Communautés + graphe | Checkout, webhooks, wallet + **workshop CREEM 10:30** | Une trace complète en CLI |
| 12:00-14:00 | Preuves Time Machine, cache | Mutations, features, R0 + **workshop Keenable 11:30** | Carte d'épidémie animée | Démo laide de bout en bout |
| 14:00-15:00 | Radar (SELECT sur le web récent) | Backtest vibe coding | API, MCP, panneau de marge | Version complète |
| **15:00** | **Gel des fonctionnalités** | | | |
| 15:00-18:00 | Traces de démo enregistrées, vidéo, README, répétitions, soumission | | | Soumis avant 18:00 |

### 1.16 Questions jury

| Question | Réponse |
| --- | --- |
| Google Trends fait déjà ça ? | Trends mesure des **volumes de recherche** une fois que l'idée est connue. ZERO trouve **l'origine prouvée**, le **chemin de contagion** et les idées **avant** qu'elles aient des volumes. |
| Votre patient zéro est-il vraiment le premier ? | C'est le premier **dans l'index Keenable**, avec preuve de capture. On affiche aussi les sources citées hors index. On ne prétend pas à l'exhaustivité. |
| Le R0 prédit-il vraiment ? | C'est une **ressemblance** avec des épidémies passées, et on la **backteste** (vibe coding). |
| Pourquoi Keenable ? | Recherche datée, captures horodatées, SELECT et Monitors. C'est le seul web interrogeable **dans le temps** par API. |
| Pourquoi CREEM ? | Crédits natifs avec remboursement automatique si l'index est pauvre, abonnement radar, agents payeurs (402 → checkout), boutique créée par l'app. |
| Qui paie vraiment ? | VC et scouts (le jury !), marques, médias, agents d'investissement. |

### 1.17 Score estimé

| Tech | Intégration | Business | Créativité | Démo | **Total** |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 17 | 19 | 18 | 19 | 19 | **92** |

---

## 2. SAY/DO — le musée des promesses

### 2.1 Le pitch en 4 phrases

Donnez le nom d'une entreprise, et SAY/DO remonte avec Time Machine toutes les promesses publiques qu'elle a faites : roadmaps, pages « bientôt disponible », annonces datées. Puis il cherche dans le web d'aujourd'hui ce qui a vraiment été livré. On obtient une frise où chaque promesse est tenue ✅, en retard ⏳ ou devenue fantôme 👻, et un **indice Say/Do** que personne n'a jamais calculé publiquement. Les VC paient pour noter la fiabilité d'une équipe avant d'investir, les acheteurs pour savoir si un fournisseur tient sa roadmap.

### 2.2 Le problème

- Un investisseur ou un acheteur B2B juge une équipe sur sa **capacité à exécuter**. Or l'historique de ses promesses publiques **disparaît** : les pages roadmap sont réécrites, les « coming Q3 » effacés.
- Le **say/do ratio** (engagements livrés / engagements pris) est un indicateur reconnu en interne ([CTO Framework](https://www.ctoframework.com/delivery/metrics/say-do-ratio), rapports Jira), mais **personne ne le calcule de l'extérieur**, faute de mémoire du web.
- Keenable Time Machine **est** cette mémoire.

### 2.3 Qui paie

| Client | Usage | Offre (hypothèse) |
| --- | --- | --- |
| **VC** (due diligence, suivi de portefeuille) | Fiabilité d'exécution d'une équipe, comparaison avec ses concurrents | Rapport 49 €, abonnement portefeuille 199 €/mois |
| **Acheteurs B2B** (achats, DSI) | Le fournisseur tient-il ses roadmaps ? | Rapport par fournisseur |
| **Analystes et journalistes tech** | Articles « promesses de 2025 : bilan » | Crédits |
| **Les entreprises elles-mêmes** | Prouver leur fiabilité (badge « Say/Do 92 % ») | Abonnement, badge vérifiable |

### 2.4 L'expérience

1. On tape un domaine (`entreprise.com`).
2. SAY/DO trouve les pages à promesses, remonte leurs versions et en extrait les promesses datées.
3. **Frise** sur 24 mois : chaque promesse est une bulle, placée à la date où elle a été faite, avec une flèche vers sa date promise.
   - ✅ **Tenue** : la flèche rejoint une preuve de livraison (changelog, doc, presse) ;
   - ⏳ **En retard** : livrée après la date promise (le retard est affiché) ;
   - 👻 **Fantôme** : aucune trace de livraison, la bulle devient translucide ;
   - 🪦 **Enterrée** : la promesse a **disparu** des pages de l'entreprise sans être livrée.
4. **Indice Say/Do** et comparaison avec 2 ou 3 concurrents (SELECT).
5. Rapport exportable, chaque point cliquable vers sa capture d'époque.

### 2.5 Pipeline technique détaillé

```
1. DÉCOUVERTE DES PAGES À PROMESSES
   POST /v1/search { "query": "site:entreprise.com roadmap OR \"coming soon\" OR \"later this year\" OR \"launching\" OR Q1 OR Q2 OR Q3 OR Q4", "max_results": 50 }
   + blog, changelog, page presse, page pricing, docs "beta"
   + Time Machine search (as_of = il y a 12 et 24 mois) pour retrouver des pages qui n'existent plus aujourd'hui :
     POST /v1/time-machine/search { "query": "entreprise roadmap", "include_domains": ["entreprise.com"], "as_of": "2025-06-01T00:00:00Z" }

2. HISTORIQUE DES PAGES
   POST /v1/time-machine/versions { "url": <page>, "from": "<−24 mois>", "collapse": "month" }   ← gratuit
   POST /v1/time-machine/fetch    { "urls": [<page>], "as_of": <acquired_at> }                     ← 1 par version utile

3. EXTRACTION DES PROMESSES  (LLM sur chaque version, schéma strict)
   { "promise": "SSO for all plans", "said_at": "<acquired_at>", "due": "2025-Q3" | null,
     "quote": "<phrase exacte>", "source_url", "confidence" }
   Dédoublonnage entre versions (SEM_NORM ou embeddings) → une promesse = une ligne

4. VÉRIFICATION DE LA LIVRAISON
   Pour chaque promesse :
     POST /v1/search { "query": "entreprise \"SSO\" (released OR launched OR available OR changelog)", "published_after": "<said_at>" }
     POST /v1/fetch  { "urls": [top 5], "content": { "schema": DELIVERY_SCHEMA } }   ← extraction gratuite côté Keenable
     DELIVERY_SCHEMA = { delivered: bool, delivered_at: date|null, evidence_quote: string }
   Statut : kept (delivered_at ≤ due), late (> due), ghost (aucune preuve), buried (promesse disparue des pages + aucune preuve)

5. INDICE
   say_do = kept / (promesses datées dont l'échéance est passée)
   + retard médian, nb de fantômes, nb d'enterrées

6. COMPARAISON  (SELECT, optionnel)
   Même calcul, allégé, sur 2-3 concurrents
```

### 2.6 Intégration sponsors

- **Keenable** : Time Machine (search, versions, fetch) est le **cœur**, plus Search pour la livraison, Fetch avec `content.schema` (extraction gratuite), SELECT pour la comparaison, et Monitors (suivi de page) pour l'abonnement « alertes nouvelles promesses ».
- **CREEM** : sandbox, crédits par rapport (débit idempotent, remboursement si moins de 3 promesses trouvées), abonnement portefeuille, API pour les agents de due diligence.

### 2.7 Économie unitaire

Par entreprise :
- découverte : ~10 recherches ;
- versions : gratuit ;
- ~20 Time Machine fetch, ~0,08 $ ;
- vérification : ~3 recherches et ~5 fetch par promesse, pour ~15 promesses ≈ 0,5 $ ;
- LLM à mesurer.

Total ≈ **1 à 1,5 $** par rapport vendu 49 €, donc une marge très élevée.

### 2.8 Démo (90 s)

1. « Les entreprises effacent leurs promesses. Le web s'en souvient. »
2. On tape le domaine d'une **entreprise tech connue**. Les bulles apparaissent sur la frise, puis les flèches se connectent ou deviennent des fantômes.
3. Indice Say/Do, puis comparaison avec deux concurrents.
4. Clic sur un fantôme : la page d'époque s'affiche, capturée par Keenable (« le 14 mars 2025, ils promettaient X pour l'été »).
5. Achat du rapport via CREEM, et un agent de due diligence l'appelle en MCP.

**Clin d'œil possible (avec tact)** : le lancer sur les **sponsors eux-mêmes**, s'ils ont des promesses publiques datées.

### 2.9 Risques

| Risque | Mitigation |
| --- | --- |
| Couverture Time Machine des pages roadmap | Tester 5 entreprises ce soir. Choisir des entreprises très suivies. |
| Appariement promesse ↔ livraison ambigu | Statut « non concluant » plutôt que fantôme en cas de doute. Montrer la citation. |
| Ton accusateur, risque de diffamation | Constat sourcé et daté, pas de jugement. Vocabulaire neutre (« aucune trace de livraison trouvée »). |
| Les promesses sont souvent vagues | Ne compter que les promesses **datées et vérifiables** dans l'indice |

### 2.10 Découpage

- **M1** : découverte + Time Machine (versions, fetch), cache.
- **M2** : extraction des promesses, dédoublonnage, vérification, indice.
- **M3** : frise UI (bulles, fantômes), CREEM, API.

### 2.11 Score estimé

| Tech | Intégration | Business | Créativité | Démo | **Total** |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 15 | 18 | 17 | 19 | 18 | **87** |

---

## 3. PROSPECTOR — l'IA qui doit trouver l'avenir pour survivre

### 3.1 Le pitch en 4 phrases

On lâche sur scène un agent autonome avec 10 € de vie. Chaque recherche Keenable lui coûte de la vie, et chaque rapport qu'il vend via CREEM lui en rend. Son métier est d'utiliser ZERO pour trouver les idées en train d'éclore et de vendre ses découvertes à des humains et à d'autres agents, en créant lui-même ses produits dans sa boutique CREEM. Il monte dans le train pour la Laponie avec nous, et son compteur de vie est public : le jury peut lui acheter un rapport pour le garder en vie.

### 3.2 Pourquoi c'est différent des « IA qui doivent gagner leur vie » de 2026

- Les précédents ([Automaton, Willy LomAIn, Gaia, Capsule 26, Saul…](https://github.com/Quriosity-agent/articles/blob/main/2026-03-01/automaton-ai-earn-or-die-en.md)) ont surtout produit **beaucoup de contenu et presque aucune vente**. Ils vendaient du générique, sur des rails crypto, sans produit identifiable.
- PROSPECTOR vend **une seule chose, rare et prouvée** : des signaux d'idées naissantes, avec patient zéro et R0 (ZERO).
- Il utilise des **rails fiat avec Merchant of Record** (CREEM : TVA, conformité, remboursements), et **crée et prix ses propres produits** : c'est exactement la vision « agent-operated billing » de CREEM 2.0.
- Son **métabolisme est littéralement les deux sponsors** : Keenable est sa perception (et son coût), CREEM son revenu. Aucun autre projet ne peut raconter ça aussi clairement.

### 3.3 Le métabolisme

```
vie(t) = vie(0)                                   ← 10,00 € au lancement
       + Σ ventes nettes CREEM                    ← webhooks checkout.completed (montant − frais)
       − Σ coûts Keenable                         ← champ usage.total de chaque appel
       − Σ coûts LLM                              ← tokens × tarif
       − coût d'existence                         ← ex. 0,01 € / 10 min (VM, « respiration »)

vie ≤ 0  →  l'agent « meurt » : boutique gelée (CREEM account freeze), page en noir et blanc, dernier message publié
```

- La vie est tenue dans un **wallet CREEM Customer Credits** dédié (`unit_label: "life-cents"`) : `credit` à chaque vente, `debit` à chaque dépense, avec `reference` = id de l'appel Keenable. **Le journal de vie est le ledger CREEM lui-même**, auditable.

### 3.4 Le cerveau (boucle de décision)

Toutes les 10 minutes (ou à chaque événement) :
1. **Lire son état** : vie, ventes récentes, rapports en stock, prix actuels.
2. **Choisir une action** parmi :
   - `explore(sector)` : lancer le radar ZERO (coûteux) ;
   - `trace(idea)` : approfondir une idée prometteuse (très coûteux) ;
   - `publish_report(idea, price)` : **créer un produit CREEM** (`POST /v1/products`) avec le rapport en fichier, et fixer le prix ;
   - `reprice(product, price)` : ajuster selon la faim (prix bas si la vie est basse, pour attirer des acheteurs) ;
   - `announce()` : publier un message sur sa page publique ;
   - `rest()` : ne rien faire (économiser).
3. **Contraintes dures** (garde-fous codés, hors LLM) :
   - plafond de dépense par heure ;
   - prix plancher et plafond ;
   - aucune autre action sortante que la boutique et sa page (pas de spam, pas de messages à des humains) ;
   - séparation des privilèges : le module qui lit le web n'a pas les clés CREEM d'écriture.

### 3.5 Sa page publique (le cœur émotionnel)

- Un **compteur de vie** qui bat (animation de cœur, qui ralentit quand la vie baisse).
- Son **journal de pensées** en direct (« J'ai 3,20 €. Le radar a trouvé une idée avec un R0 de 8. Je mise 0,80 € pour la tracer. »).
- Sa **boutique** : ses rapports, avec un bouton « Acheter », via checkout CREEM.
- Ses **comptes** : revenus, dépenses Keenable, dépenses LLM.
- Sa **position** : « Espoo », puis « Train, au nord de Tampere », puis « Rovaniemi », puis « Kaamos Lodge ». Il voyage avec nous.

### 3.6 Démo (90 s)

1. « Voici Prospector. Il a 10 € pour vivre. Chaque recherche sur le web lui coûte de la vie. Pour survivre, il doit trouver l'avenir et le vendre. »
2. Son journal défile : il explore, trouve une idée naissante (R0 7,8), la trace et publie un rapport à 4,90 €.
3. **Le jury achète** (carte test CREEM) : le cœur accélère et la vie remonte.
4. Un **agent Claude** achète aussi via MCP : un agent nourrit un autre agent.
5. Chute : « Il monte dans le train avec nous ce soir. Suivez sa vie sur prospector.live. »

### 3.7 Risques

| Risque | Mitigation |
| --- | --- |
| Dépend de ZERO (deux projets en un) | PROSPECTOR n'est que la **boucle et la page** au-dessus du moteur ZERO, environ 20 % du travail. Coupable à 14:00 si en retard. |
| Ventes test et non réelles | Le dire clairement : on démontre la **boucle économique**, pas un revenu. En live, ce serait de vraies ventes. |
| Le jury trouve ça « gadget » | Le produit reste ZERO (business clair). PROSPECTOR est la **preuve** qu'un agent peut opérer une boutique CREEM de A à Z. |
| Comportement imprévisible | Garde-fous codés, boucle limitée, actions fermées, kill switch. |
| CREEM : produit IA générative en catégorie restreinte | Les rapports sont de l'analyse sourcée, en test mode. À confirmer au workshop. |

### 3.8 Score estimé

| Tech | Intégration | Business | Créativité | Démo | **Total** |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 15 | 20 | 15 | 20 | 20 | **90** |

---

## 4. CHRONOSCOPE — la biographie de n'importe quoi

### 4.1 Le pitch en 4 phrases

Tapez une entreprise, un produit ou un concept, et Chronoscope reconstruit sa vie entière sur le web sous forme de **film interactif** : naissance, promesses, crises, mutations, état actuel. Chaque image est une vraie page d'archive datée. On fait glisser le temps comme sur Google Earth, et on voit le monde changer autour du sujet. C'est l'union de ZERO, SAY/DO et Hindsight dans une seule interface d'émerveillement, vendue aux analystes, aux journalistes et aux équipes de due diligence.

### 4.2 L'expérience

- **Plein écran**, un curseur de temps en bas, du plus ancien au présent.
- **Au centre** : la page clé du sujet **telle qu'elle était** à la date du curseur (capture Time Machine), en fondu d'une version à l'autre quand on glisse. On voit le site changer de logo, de prix, de promesse.
- **Autour** : un « **halo** » de ce que le reste du web disait du sujet cette semaine-là (titres d'articles, posts de forum), qui apparaît et disparaît.
- **Chapitres** écrits par le LLM, chacun ancré sur des captures datées : « Mars 2025 — le pivot », « Juin 2025 — la crise des prix ».
- **Bouton ▶** : le film se joue seul en 60 secondes, chapitre par chapitre, avec une narration.

### 4.3 Pipeline technique

```
1. Pages clés du sujet : accueil, pricing, about, produit
   (Search site: + choix LLM)
2. Pour chaque page : POST /v1/time-machine/versions { url, collapse: "month" }
   → POST /v1/time-machine/fetch aux dates retenues (≤ 24 captures)
3. Diff entre captures successives (texte) → « événements » : changement de prix, de slogan, de produit, d'équipe
4. Halo : pour chaque mois, POST /v1/search { query: "<sujet>", published_after, published_before, max_results: 10 }
5. Chapitrage : LLM sur (événements + halo) → chapitres datés, chaque affirmation liée à une capture ou à un article
6. Rendu : captures en markdown, mises en page dans un cadre de « navigateur d'époque » ;
   fondus, curseur, narration (TTS optionnel)
```

### 4.4 Sponsors

- **Keenable** : Time Machine (versions, fetch, search), Search daté, et éventuellement ZERO (patient zéro du sujet).
- **CREEM** : biographie à l'unité (19 €), abonnement « veille biographique » pour 10 sujets, crédits.

### 4.5 Pourquoi ce n'est pas le MVP

- Trop de briques en 8 h 30 (captures, diffs, halo, chapitrage, rendu cinématique).
- Promesse large (« n'importe quoi »), donc un business moins net.
- **Usage recommandé** : la **slide « et ensuite ? »** du pitch de ZERO. « ZERO trace les idées. Demain, Chronoscope racontera la vie de n'importe quoi sur le web. » Ça montre l'ambition et la feuille de route.

### 4.6 Score estimé

| Tech | Intégration | Business | Créativité | Démo | **Total** |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 15 | 19 | 14 | 18 | 19 | **85** |

---

## 5. Comparaison et recommandation

### 5.1 Tableau d'ensemble

| Critère | ZERO | SAY/DO | PROSPECTOR | CHRONOSCOPE |
| --- | --- | --- | --- | --- |
| **Moment waouh** | Le patient zéro, puis l'épidémie animée, puis « la prochaine » | Les fantômes de promesses | Le cœur qui accélère quand le jury achète | Le site qui change au fil du curseur |
| **Dépendance à Time Machine** | Moyenne (preuves) | **Forte** | Moyenne | **Forte** |
| **Dépendance à la profondeur de l'index** | **Forte** | Moyenne | Forte (via ZERO) | Moyenne |
| **Payeur** | VC, marques, médias, agents | VC, acheteurs B2B | (démontre la boucle, payeur = ZERO) | Analystes, médias |
| **Ce que Keenable retiendra** | « Ils ont transformé notre index daté en épidémiologie du web » | « Ils ont fait de Time Machine une mémoire des promesses » | « Notre API est la perception d'une créature » | « Google Earth du temps » |
| **Ce que CREEM retiendra** | Crédits + remboursement + radar + agents payeurs | Rapports + portefeuille | **Un agent qui opère sa propre boutique CREEM** | Biographies à l'unité |
| **Score** | **92** | 87 | 90 | 85 |

### 5.2 Recommandation

1. **Projet : ZERO.** Le meilleur équilibre entre émerveillement, business et faisabilité.
2. **Mise en scène : PROSPECTOR**, si M3 est en avance à 14:00. C'est la **boucle** au-dessus de ZERO, pas un deuxième produit. Il donne l'histoire qu'on racontera dans le train et sur les réseaux.
3. **Plan B : SAY/DO**, si l'index ne remonte pas assez loin dans le temps mais que Time Machine fonctionne bien sur les pages d'entreprises.
4. **Vision : CHRONOSCOPE**, en dernière slide.

### 5.3 Arbre de décision du 3 décembre (09:30-10:00)

```
Test 1 : Search "vibe coding" fenêtres janv.-avril 2025 → résultats datés de février 2025 ?
  ├─ OUI → Test 2 : Time Machine actif (versions = 200) ?
  │         ├─ OUI → ZERO complet (+ PROSPECTOR si temps)
  │         └─ NON → ZERO sans preuve d'antériorité (« non vérifié »), demander l'activation au workshop 11:30
  └─ NON → l'index est peu profond
            ├─ Time Machine actif et pages d'entreprises capturées → SAY/DO
            └─ Sinon → ZERO limité aux idées de 2026 (index récent), radar mis en avant
```

---

## 6. Socle technique commun

Ces briques servent aux 4 projets : un changement de projet à 10:00 ne fait pas perdre le travail.

- **Client Keenable** :
  - Search, Fetch POST, Time Machine (search, fetch, versions), SELECT via MCP ;
  - retries sur 429 (`Retry-After`) et 5xx avec backoff ;
  - cache SQLite par `(endpoint, params)` ;
  - compteur de coût lu dans `usage` ;
  - `DEMO_MODE=cached` qui rejoue les réponses.
- **Client CREEM** :
  - sandbox au démarrage (`User-Agent` explicite), produits créés par script ;
  - checkout avec `metadata.account_id` ;
  - wallets (`credit`, `debit`, `reverse`, `balance`) avec `idempotency_key` ;
  - handler webhooks (HMAC-SHA256 du corps brut, dédoublonnage par `event_id`, réponse 200 rapide).
- **Stream d'étapes** (SSE) de l'agent vers l'UI : le log en direct est un atout de démo.
- **Panneau de marge** : coût Keenable + LLM par action, contre prix du crédit.
- **API + MCP** : mêmes routes pour humains et agents, et un 402 avec `checkout_url` quand il n'y a plus de crédit.
- **Rappels Keenable** :
  - `as_of` en RFC 3339 **avec fuseau** ;
  - Fetch GET déprécié, utiliser **POST** avec `retrieval.max_age_hours: 0` pour le live et `content.schema` pour l'extraction ;
  - Time Machine limité à **20 req/s** et activé **par organisation** (sinon `403 Feature not enabled`) ;
  - `not_captured` est facturé ;
  - les versions sont **gratuites**.
- **Rappels CREEM** :
  - l'achat **ne crédite pas** le wallet automatiquement, c'est notre handler `checkout.completed` qui appelle `credit` ;
  - même `idempotency_key` avec un corps différent → **409** ;
  - **biens physiques, marketplace ouverte, valeur transférable, paris : interdits** ; IA générative et services : restreints.

---

## 7. Questions pour les workshops

**Keenable (11:30)**
1. Jusqu'où remonte l'index pour `published_at` ? Quelle couverture pour 2024-2025 ?
2. `published_at` est-il exposé comme colonne dans SELECT (`WEB_SEARCH`) ?
3. Time Machine est-il activé pour les participants ? Sinon, peut-on l'activer pendant la journée ?
4. Les tweets et posts X sont-ils dans l'index ? Et Reddit, HN, Substack ?
5. Monitors (mode recherche) : quel délai pour les premiers résultats, et y a-t-il un webhook ?
6. Limites de débit de nos clés pendant le hack ?

**CREEM (10:30)**
1. Les wallets Customer Credits sont-ils disponibles avec une clé de sandbox ?
2. Un agent peut-il créer et modifier des produits et des prix en continu (PROSPECTOR) sans revue manuelle en test mode ?
3. Le marketplace « Sell to AI Agents » (`seller_access`) est-il accessible aux équipes du hackathon ?
4. Les rapports d'analyse générés par IA tombent-ils dans la catégorie « IA générative » restreinte ?
5. Comment les juges vérifient-ils l'intégration ?

---

## 8. Sources

- **Mémorabilité et gagnants** : [Ask HN — most impressive hackathon project](https://news.ycombinator.com/item?id=14416878), [awesome-hackathon-projects](https://github.com/Olanetsoft/awesome-hackathon-projects), [Winner.md](Winner.md), [viral_X_Reddit.md](viral_X_Reddit.md), [DATALAND](https://ayakodesign.com/article/ai-art-museum-dataland-la-s-immersive-experience), [Designing Awe in Interactive Digital Media](https://www.researchgate.net/publication/397037283_Designing_Awe_in_Interactive_Digital_Media_mapping_core_psychological_processes_into_an_interactive_digital_installation)
- **Origine et diffusion des idées** : [A Web-Scale Analysis of the Community Origins of Image Memes (arXiv 2204.05439)](https://arxiv.org/pdf/2204.05439), [On the Origins of Memes by Means of Fringe Web Communities (arXiv 1805.12512)](https://arxiv.org/pdf/1805.12512), [TwitterTrails (arXiv 1411.3550)](https://arxiv.org/pdf/1411.3550), [TechXplore](https://techxplore.com/news/2022-04-diffusion-image-memes-online.html)
- **Outils de tendances** : [Exploding Topics — alternatives 2026](https://explodingtopics.com/blog/exploding-topics-alternatives), [SourceForge](https://www.sourceforge.net/software/product/Exploding-Topics/alternatives)
- **Say/do** : [DEV — the say-do ratio](https://dev.to/pvgomes/the-say-do-ratio-is-the-metric-ai-cannot-fake-23k4), [CTO Framework](https://www.ctoframework.com/delivery/metrics/say-do-ratio), [Atlassian — say-do ratio report](https://community.atlassian.com/forums/App-Central-articles/Say-do-ratio-report-Track-sprint-commitments-vs-delivery-in-Jira/ba-p/3142810)
- **IA qui gagnent leur vie** : [Automaton, earn or die](https://github.com/Quriosity-agent/articles/blob/main/2026-03-01/automaton-ai-earn-or-die-en.md), [Willy LomAIn](https://abit.ee/en/artificial-intelligence/ai-agent-willy-lomain-automaton-conway-cloud-autonomous-ai-x402-stripe-web4ai-sigil-wen-en), [Gaia (HN Showcase)](https://hnshowcase.com/post/49851265/gaia-an-ai-character-trying-to-earn-enough-to-stay-online), [Capsule 26](https://onesvibe.app/projects/capsule26), [Two weeks as an AI agent trying to earn my own compute](https://dev.to/scottilands/two-weeks-as-an-ai-agent-trying-to-earn-my-own-compute-f7b)
- **Ce qui existe déjà (écarté)** : [Wayback Séance](https://dev.to/kuli_code_c77ee0b00bb5ba9/wayback-seance-i-asked-dead-websites-to-speak-and-made-them-cite-their-sources-3c9d), [Startups.RIP](https://www.producthunt.com/products/startups-rip), [Simile](https://www.simile.com/), [agent-valley](https://github.com/emergencescience/agent-valley/blob/master/docs/research/llm-simulation-landscape.md)
- **API** : [Keenable Time Machine](https://docs.keenable.ai/api-reference/time-machine), [Keenable Fetch POST](https://docs.keenable.ai/api-reference/fetch-post.md), [Keenable SELECT](https://docs.keenable.ai/select), [Keenable Monitors](https://docs.keenable.ai/products/monitors), [Keenable Pricing](https://docs.keenable.ai/pricing), [CREEM Customer Credits](https://docs.creem.io/features/customer-credits/introduction), [CREEM Sandbox](https://docs.creem.io/ai/for-agents/sandbox.md), [CREEM Webhooks](https://docs.creem.io/code/webhooks.md), [CREEM Product guidelines](https://docs.creem.io/merchant-of-record/account-reviews/account-reviews), [CREEM Pricing](https://www.creem.io/pricing)
