# Revue indépendante des preuves — troisième vague

> 2 décembre 2026. **28 requêtes de recherche réellement exécutées**, 20 URL soumises à ouverture, puis recherches dans les pages et un lien de post suivi. [Journal](review_queries.md). Cette revue porte sur une vingtaine d’affirmations importantes ; elle ne certifie pas tout le corpus et n’a exécuté aucun des prototypes.

## Verdict de la revue

Les principaux palmarès techniques examinés existent dans des sources officielles lisibles : Anthropic, SKALE, Cronos, Xero et Google. Les corrections déjà faites dans les dossiers sur les catégories de prix et les limites des prototypes sont globalement justifiées.

Les points qui demandent le plus de prudence restent **les annonces sociales uniquement vues par miroir**, les déductions de valeur commerciale à partir de buzz et l’assimilation d’un prototype primé à un produit autonome fonctionnant pour toute entrée.

## 1. Contrôles sur vingt affirmations matérielles

| # | Affirmation / emplacement | Verdict et portée de la preuve | Source consultée |
| --- | --- | --- | --- |
| 1 | Winner.md : CrossBeam, Elisa, PostVisit.ai, TARA et Conductr, palmarès Opus 4.6 | **Confirmé directement** : mêmes projets et catégories ; annonce le 20 avril 2026. | [Anthropic officiel](https://claude.com/resources/articles/meet-the-winners-of-our-built-with-opus-4-6-claude-code-hackathon) |
| 2 | Winner.md : les cinq gagnants Opus 4.6 ont des profils métier, quatre non-développeurs | **Confirmé comme description de l’organisateur**, pas statistique sur tous les hackathons. | Même [article Anthropic](https://claude.com/resources/articles/meet-the-winners-of-our-built-with-opus-4-6-claude-code-hackathon) |
| 3 | Winner.md : Medkit premier Opus 4.7 | **Confirmé directement** ; outil de formation pour médecins/résidents, avec patients simulés. Ne pas le présenter comme une clinique réelle. | [Anthropic officiel](https://claude.com/resources/articles/meet-the-winners-of-built-with-opus-4-7-claude-code-hackathon) |
| 4 | Winner.md : Wrench Board, Maieutic, Puppet Theater, MaestrIA et ARIA primés | **Confirmé directement**, catégories concordantes ; annonce le 15 juin 2026. | Même [article officiel](https://claude.com/resources/articles/meet-the-winners-of-built-with-opus-4-7-claude-code-hackathon) |
| 5 | Winner.md : Tekton, Sim Francisco, Custom Universe, trois premiers Build Day | **Confirmé directement** ; événement du 13 juin, annonce du 17 juin 2026. | [Anthropic officiel](https://claude.com/resources/articles/meet-the-winners-of-our-claude-opus-4-8-build-day-hackathon) |
| 6 | Winner.md / competitors_deep.md : Tekton publié sans LLM au runtime | **Confirmé dans le README courant** : artefacts figés rendus par React Three Fiber. Cela ne réfute pas l’usage d’agents pour construire les artefacts. | [README Tekton](https://github.com/tangxiya-star/Tekton/blob/main/README.md) |
| 7 | Winner.md : World of Geneva premier global, Moltbet deuxième | **Confirmé directement** par SKALE ; intitulé global « Best Agentic App / Agent ». | [SKALE officiel](https://www.skale.space/blog/san-francisco-agentic-commerce-x402-hackathon-recap-winners) |
| 8 | Winner.md : Superpage/Pincer Coinbase, Legasi Virtuals, RequestTap AP2 | **Confirmé directement** dans les catégories du palmarès SKALE. Ne pas les déplacer de track. | Même [palmarès officiel](https://www.skale.space/blog/san-francisco-agentic-commerce-x402-hackathon-recap-winners) |
| 9 | Winner.md : Intent Firewall prix Dev Tooling, SoulForge Market prix Agentic Finance | **Confirmé directement** ; annonce du 27 février 2026. | [Cronos officiel](https://blog.cronos.com/p/announcing-the-cronos-x402-hackathon) |
| 10 | Winner.md : AgentFabric récompensé par 24 000 USD | **À garder sous forme de résidence annoncée**, pas argent déjà versé ; la page parle de Builder Residency. | Même [palmarès Cronos](https://blog.cronos.com/p/announcing-the-cronos-x402-hackathon) |
| 11 | Winner.md / competitors_deep.md : Lore, agents vendant des recherches, troisième World ID Agent Pass | **Confirmé dans le texte indexé ETHGlobal**, ouverture complète non obtenue dans cette revue. Fonctionnement = description d’équipe, non test. | [Fiche ETHGlobal](https://ethglobal.com/showcase/lore-erhy9) |
| 12 | Même dossier : Votive deuxième 1inch Build an Aqua App | **Confirmé dans le texte indexé ETHGlobal** ; architecture annoncée, pas capacité arbitraire prouvée. | [Fiche ETHGlobal](https://ethglobal.com/showcase/votive-p78qo) |
| 13 | video_linkedin_reels.md : ReelTake, Productivity Powerhouse, 3 000 GBP | **Confirmé directement par Xero** ; transformation de relevés de billetterie en factures. Le paiement des recettes de tiers n’est pas démontré. | [Xero officiel](https://devblog.xero.com/the-summer-of-xero-developer-london-denver-and-the-rise-of-the-builder-42e0b0893a8d) |
| 14 | Même dossier : Cart-to-Kitchen grand prix GKE | **Confirmé dans le palmarès Google** ; panier vers recettes, Amie Wei. | [Google officiel](https://cloud.google.com/blog/topics/developers-practitioners/winners-and-highlights-from-gke-hackathon) |
| 15 | Même dossier : GibberLink grand prix mondial | **Confirmé par ElevenLabs**. La transition est conçue par les auteurs ; ne pas parler de langue secrète spontanément inventée. | [ElevenLabs officiel](https://elevenlabs.io/blog/announcing-the-winners-of-the-elevenlabs-worldwide-hackathon) |
| 16 | competitors_deep.md : SmartCart premier VC Big Bet Challenge | **Source organisateur accessible** ; les glyphes gras/emoji disparaissent de l’ouverture, mais le résultat indexé conserve la médaille et le nom de catégorie. Conserver cette limite de rendu. | [Post Hack-Nation](https://www.linkedin.com/posts/hack-nation_hacknation-vcbigbet-startups-activity-7435812080491839488-gDiE) |
| 17 | local_winners_deep.md : HoldFast / The Revolutionaries / Crux, podium SF | **Texte du compte organisateur présent sur miroir**, avec post précis retrouvé et daté du 19 novembre 2026. Pas d’accès natif X revendiqué. | [Post précis sur miroir](https://www.teapawt.org/HackIterate/status/2123453751360885100) |
| 18 | local_winners_deep.md : Crux sélectionne les diagnostics par information/coût | **Confirmé dans le README courant, avec restrictions fortes** : bibliothèque de diagnostics prédéfinis et régénération encore simulée ; évaluation principale sur une tâche. | [Repo Crux](https://github.com/mian-abd/Crux) |
| 19 | papers.md : premier choix de proposition sélectionné 60–100 % dans Magentic Marketplace | **Confirmé au §5.4**, selon modèle/scénario. Ce n’est pas une statistique de tous les agents acheteurs réels. | [Texte de l’étude](https://arxiv.org/html/2510.25779v1) |
| 20 | papers.md : étude 2411.10109 révisée en novembre 2026, titre changé | **Confirmé directement** : v4 du 16 novembre ; le titre actuel porte sur les simulations ancrées dans des self-reports riches. | [Page arXiv](https://arxiv.org/abs/2411.10109) |

## 2. Précisions à répercuter dans la synthèse

### Crux : ne pas vendre l’optimisation de budget comme un gain déjà général

Le README documente aussi un résultat négatif sur BoxingGym : la sélection EIG **n’y bat pas la sélection aléatoire** dans le protocole décrit. La leçon utile est donc la traçabilité, la comparaison et l’aveu d’échec ; elle n’autorise pas à dire « notre essaim utilisera toujours mieux le budget qu’un agent ». [README, sections limites et BoxingGym](https://github.com/mian-abd/Crux).

### Tekton : séparer provenance et certitude absolue

La classe `conjecture` peut être rendue si elle est clairement marquée. « Rien sans source » ne signifie pas « tout est directement mesuré ». Un élément peut être déduit de règles ou rester conjectural. Pour notre produit, les catégories de provenance sont plus utiles qu’un badge de vérité universelle. [README, Data and Citations](https://github.com/tangxiya-star/Tekton/blob/main/README.md).

### Verdict : l’analyse de code du dossier concurrent est justifiée

La fonction consultée accepte une URL connue, un domaine connu ou certaines sous-chaînes, puis pose un indicateur. Elle ne compare pas le contenu d’une preuve à chaque affirmation. La phrase du dossier « pas de vérification d’implication textuelle dans cette fonction » est précise ; éviter d’en déduire qu’aucun autre composant du projet ne raisonne sur les preuves. [verifier.py](https://github.com/Anna-ray/verdict/blob/main/verifier.py).

### Marketplace : lire au-delà d’un titre marketing CREEM

Un billet CREEM emploie « marketplace », mais son corps distingue explicitement le catalogue vendu par un seul business avec collaborateurs des vendeurs externes payés pour leurs propres listings. Les conditions §10.9 limitent les splits aux collaborations. La formulation robuste est donc : **ne pas supposer que les splits permettent de régler des vendeurs indépendants**. [Conditions](https://www.creem.io/terms), [explication CREEM](https://www.creem.io/blog/what-is-a-subscription-based-marketplace).

## 3. Éléments qui restent fragiles ou à qualifier

| Affirmation du corpus | Ce que cette revue a pu faire | Traitement recommandé |
| --- | --- | --- |
| Upsala gagnant Junction 2026 | La requête indépendante n’a pas remonté de source primaire lisible ; ouverture du miroir Globuya échouée. | Garder « corroboré par les sources sociales de la deuxième vague », et fonctionnement non résolu. Ne pas en faire la principale preuve d’un pattern gagnant. |
| Palmarès Prompt Marketing/Strategy | Les URL officielles ont échoué dans cette revue, bien que l’agent précédent ait reçu leur contenu. | Les citer comme source officielle consultée dans la vague précédente ; conserver le statut « résultats non annoncés » pour Strategy. Une erreur de lecture actuelle ne réfute pas la collecte précédente. |
| 230 000 posts bruts du SideProject Census | Le README ouvert confirme 90 758 projets et médiane d’un upvote ; 230 000 n’y figure pas. | Attacher 230 000 au post d’auteur qui le donne ; le repo ne suffit pas à ce chiffre. |
| Métriques d’étoiles GitHub | Page et index peuvent diverger selon leur date de collecte. | Conserver « environ / affiché dans l’index », sans employer ces chiffres pour classer la valeur commerciale. |
| Procure-OS démo intégrale | Le repo est accessible, mais le lecteur n’a pas rendu de README complet dans cette revue. | La preuve des détails repose sur la lecture de la deuxième vague ; garder explicite ERP simulé et fournisseur joué. |
| Vidéos et Reels | Aucun visionnage ou transcript intégral obtenu ici. | Ne pas qualifier une analyse de montage ou d’actions plan par plan comme observation directe. |
| Nombre total de recherches | Les journaux comptent des chaînes soumises, y compris les résultats négatifs. | Additionner les recherches effectivement journalisées ; dédupliquer globalement avant d’annoncer un total « distinct ». |

## 4. Corrections éditoriales concrètes au dossier principal

1. **Winner.md, paragraphe Aaltoes Prompt** : « le nom exact du projet n’est pas suffisamment établi » et « lecture complète a échoué » décrivent la première vague. Ajouter un renvoi explicite vers la deuxième vague, qui résout plusieurs noms et prix.
2. **Winner.md, Junction** : « grand gagnant 2026 non établi » doit être daté « lors de la première vague » ou remplacé par le statut corroboré de la deuxième. Garder la mécanique Upsala non résolue.
3. **video_linkedin_reels.md, SmartCart** : remplacer « catégorie non précisée » par « VC Big Bet Challenge, selon annonce Hack-Nation ; source indexée ».
4. **papers.md, texte Crux éventuel** : si ajouté, préciser limites et résultat négatif, plutôt que présenter l’EIG comme une amélioration garantie.
5. Les pistes type « marché de savoir-faire » dans les tableaux sont des **hypothèses**. Dans la synthèse, expliciter si elles signifient catalogue du marchand ou vendeurs indépendants.

## 5. Conséquence pour la main track

Le corpus justifie de combiner une **mécanique observable**, une **source externe qui change réellement le résultat**, et une **unité numérique vendue par notre équipe**. Il ne prouve pas qu’un sujet populaire paiera, qu’une simulation prédit le monde, ni qu’un paiement de test constitue une vente réelle.

Les prototypes qui donnent le plus de matière technique à copier conceptuellement sont ceux qui publient aussi leurs limites : Tekton, Crux et les cas Prompt avec évaluations. Ce jugement est notre analyse de leur documentation, pas une explication officielle du vote des jurys.

