# Papiers et mécanismes techniques pour Arctic Express

> Recherche du 2 décembre 2026. **104 requêtes académiques + 18 requêtes sponsors** : voir [journal](research/technical_queries.md). Les abstracts, pages des auteurs et repos officiels sont la base du corpus ; deux études ont fait l’objet de lectures ciblées du texte HTML pour vérifier les chiffres. Ce document ne prétend pas que tous les articles ont été lus intégralement ni que leurs expériences ont été reproduites.
>
> But : identifier des mécanismes que trois personnes peuvent adapter pendant le Ground Hack. Un résultat publié n’est pas une garantie de performance pour notre produit. Les applications proposées ci-dessous sont **nos hypothèses**, pas des conclusions des auteurs.

## 1. Ce que la recherche change dans notre choix

La recherche web n’oblige pas à construire un moteur de réponses. Elle peut alimenter une **simulation**, un **jeu ancré dans l’actualité**, un **atelier de réparation**, une **négociation**, une **carte à explorer** ou un **service numérique vendu à la demande**. Le paiement peut acheter une action ou une capacité, plutôt qu’un abonnement au chatbot.

Cinq mécanismes particulièrement transférables :

| Mécanisme | Recherche qui l’étaye | Ce qu’on peut adapter en une journée |
| --- | --- | --- |
| Décomposer une demande puis chercher en parallèle | Search-R1, ParallelSearch, STORM | 3–5 recherches complémentaires, résultats visibles, budget borné |
| Faire converser des rôles dont chacun cherche des preuves | Co-STORM, CAMEL, Magentic Marketplace | Acheteur, expert, contradicteur ; conversation courte qui produit un choix |
| Transformer beaucoup de pages en objets structurés | LOTUS, DocETL, WebLists, SABER | Tableau de pièces, lieux, offres ou services avec source par ligne |
| Mettre le monde réel dans une simulation | Generative Agents, Concordia, AgentSociety | Petit marché ou petite ville dont les règles sont explicites |
| Vérifier le résultat final et l’état du paiement | τ-bench, Alipay-PIBench, AgentDojo | Montrer qu’une action a réellement abouti et qu’elle n’est débitée qu’une fois |

## 2. Recherche, exploration et synthèse

| Référence primaire | Date initiale | Apport vérifié | Application possible / limite |
| --- | --- | --- | --- |
| [Search-R1](https://arxiv.org/abs/2503.09516) | mars 2025 | Entraînement RL de raisonnements avec plusieurs recherches. Les auteurs rapportent +41 % et +20 % face aux baselines RAG pour deux tailles de Qwen2.5. | Inspirer une boucle de recherche ; ces gains ne s’appliquent pas à notre simple orchestration. |
| [ParallelSearch](https://arxiv.org/abs/2508.09303) | août 2025 | Apprendre à décomposer une requête et lancer des sous-recherches en parallèle. | Décomposer manuel/LLM puis paralléliser ; aucun entraînement à refaire pendant le hack. |
| [Deep Research: A Survey of Autonomous Research Agents](https://arxiv.org/abs/2508.12752) | août 2025 | Panorama des agents qui planifient, récupèrent et synthétisent des preuves web. | Séparer exploration, collecte et synthèse pour rendre la démo lisible. |
| [BrowseComp](https://arxiv.org/abs/2504.12516) | avril 2025 | 1 266 questions difficiles demandant de retrouver des informations entremêlées. | Source d’inspiration pour une chasse aux indices ; pas un benchmark complet faisable en huit heures. |
| [STORM / Assisting in Writing Wikipedia-like Articles](https://aclanthology.org/2024.naacl-long.347/) | 2024 | Plusieurs perspectives génèrent des questions avant de construire le plan d’un article sourcé. | Pour un dossier de réparation, une enquête ou une visite : chercher d’abord les angles manquants. |
| [Co-STORM / Into the Unknown Unknowns](https://arxiv.org/abs/2408.15232) | août 2024 | L’utilisateur observe et oriente une conversation d’agents ; carte mentale et rapport. | L’interface peut être un débat que l’utilisateur interrompt. Les préférences utilisateurs mesurées restent propres à l’étude. |
| [PaperQA2 / Language agents achieve superhuman synthesis of scientific knowledge](https://arxiv.org/abs/2409.13740) | septembre 2024 | Agent de synthèse scientifique évalué sur des tâches de littérature. | Modèle d’un livrable spécialisé avec citations ; le titre ne signifie pas une supériorité générale sur les chercheurs. |
| [FreshLLMs](https://arxiv.org/abs/2310.03214) | octobre 2023 | FreshQA étudie les faits récents et les questions à prémisse fausse ; FreshPrompt apporte des résultats de recherche. | Vérifier les prémisses avant d’exécuter une demande : pièce compatible ? commerce encore ouvert ? |
| [DailyQA](https://arxiv.org/abs/2505.17162) | mai 2025 | Questions dynamiques issues des révisions de Wikipédia ; importance du reclassement des résultats web. | L’ancien fichier nommait vaguement cette référence « time-sensitive queries » : voici son titre exact. |
| [LiveNewsBench](https://huggingface.co/datasets/YunfanZhang42/LiveNewsBench) | février 2026 | Jeu de questions fraîches avec données et code publiés par les auteurs. | Tester une actualité vraiment nouvelle, au lieu de choisir un exemple mémorisé par le modèle. |

### Lecture approfondie : Co-STORM

Le mécanisme intéressant est la **découverte de questions que l’utilisateur n’aurait pas posées**. Un agent pose les questions, un autre apporte des preuves et un modérateur maintient le fil. L’utilisateur peut intervenir. Le produit rend l’exploration observable avec une carte mentale.

Transposition possible : un acheteur veut réparer un appareil. Le réparateur cherche la panne, le documentaliste les pièces compatibles, le contradicteur les raisons pour lesquelles cette réparation ne fonctionnerait pas. Keenable apporte les pages réelles ; CREEM vend un dossier numérique ou une séance de recherche. Une conversation sans preuve ni résultat concret perdrait l’intérêt du mécanisme.

## 3. Le web comme matériau structuré

| Référence primaire | Date | Apport vérifié | Transfert possible |
| --- | --- | --- | --- |
| [LOTUS / Semantic Operators](https://arxiv.org/abs/2407.11418) | 2024, révisé 2025 | Opérateurs de filtre, jointure, classement et agrégation décrits en langage naturel ; optimisation avec référence à un algorithme « gold ». | Joindre besoins et offres, pièces et compatibilités, lieux et contraintes. |
| [Palimpzest / A Declarative System for Optimizing AI Workloads](https://arxiv.org/abs/2405.14696) | mai 2024 | Choisir des plans qui arbitrent qualité, coût et temps. Cas de legal discovery, immobilier et schémas médicaux. | Faire choisir à l’utilisateur un budget ou une profondeur ; afficher la différence mesurée. |
| [DocETL](https://arxiv.org/abs/2410.12189) | octobre 2024 | Réécrit les pipelines d’analyse documentaire, en décomposant tâches et documents puis évaluant les résultats. | Un appel LLM unique ne suffit pas toujours à retrouver tous les éléments d’un document long. |
| [MOAR](https://arxiv.org/abs/2512.02289) | décembre 2025 | Optimisation multiobjectif des réécritures DocETL. | Une sortie « rapide » et une sortie « approfondie » doivent avoir un compromis explicite. |
| [SABER](https://arxiv.org/abs/2509.00277) | août 2025 | Algèbre sémantique et syntaxe compatible SQL pour documents. | Composer extraction, filtre et regroupement ; inspiration conceptuelle pour SELECT. |
| [SemBench](https://sembench.github.io/SemBench/) | 2025–2026 | Scénarios multimodaux avec vérité terrain, comparaison qualité/coût/efficacité. | Les exemples biodiversité, dégâts automobiles et tableaux montrent que le champ dépasse les rapports B2B. |
| [Sema / SemaSQL](https://arxiv.org/abs/2603.11622) | mars 2026 | Moteur sur DuckDB qui intègre les opérations sémantiques et leur optimisation. | Filtrer les lignes inutiles avant les opérations LLM coûteuses. |
| [WebLists](https://arxiv.org/abs/2504.12682) | avril 2025 | 200 tâches ; BardeenAgent combine compréhension et extraction exécutable. Les auteurs rapportent 66 % de rappel et coût par ligne réduit. | Une carte ou un catalogue doit gérer les listes et la pagination, pas seulement lire la page d’accueil. |
| [NEXT-EVAL](https://arxiv.org/abs/2505.17125) | mai 2025 | Cadre de comparaison des extracteurs de données web traditionnels et LLM. | Valider chaque champ ; « JSON valide » et « données exactes » sont deux choses distinctes. |
| [ScrapeGraphAI-100k — repo des auteurs](https://github.com/ScrapeGraphAI/scrapegraph-100k-paper) | 2026 | 93 695 exemples de génération contrainte par schéma issus de télémétrie opt-in. Le titre a évolué entre versions. | Référence pour schémas et évaluation ; pas un corpus à intégrer sans examiner licence et contenu. |
| [LiveWeb-IE — repo des auteurs](https://github.com/sbY99/LiveWeb-IE) | 2026 | Benchmark d’extraction sur le web en ligne. | Prévoir les pages inaccessibles ; ne pas annoncer un prix ou une compatibilité non extrait. |
| [Semantic Integrity Constraints](https://arxiv.org/abs/2503.00600) | mars 2025 | Contraintes déclaratives pour fiabiliser les traitements de données augmentés par IA. | Exemples : prix positif, devise renseignée, source présente, résultat compatible avec la demande. |

### Lecture approfondie : LOTUS, DocETL et Keenable

La parenté scientifique est utile, mais il serait excessif de dire que Keenable est « l’implémentation commerciale directe » de ces papiers sans preuve des auteurs. **Le rapprochement est architectural** : traiter extraction, filtre et jointure comme des opérations composables.

La documentation officielle [SELECT](https://docs.keenable.ai/select) décrit une requête DuckDB en lecture seule, qui fait chercher et lire les pages puis rend des lignes structurées. Le [showcase officiel](https://keenableai.github.io/select-showcase/) montre des rapports avec trajectoires complètes. Ce matériau est pertinent pour comprendre les possibilités et la latence ; il ne constitue pas un benchmark indépendant.

## 4. Factualité, preuves et désaccords

| Référence primaire | Résultat / mécanisme | Ce qu’il faut en faire |
| --- | --- | --- |
| [FActScore](https://arxiv.org/abs/2305.14251) | Découper le texte en faits atomiques puis mesurer ceux que soutient une source fiable. | Produire des fiches de preuve au lieu d’un score opaque sur un gros paragraphe. |
| [SAFE / Long-form factuality](https://arxiv.org/abs/2403.18802) | Évaluation des faits par recherche ; accord de 72 % avec les annotations humaines dans leur expérience. | Inspiration méthodologique ; pas « notre vérificateur est exact à 72 % ». |
| [Repo SAFE des auteurs](https://github.com/google-deepmind/long-form-factuality/tree/main/eval/safe) | Pipeline et explication des désaccords avec les annotateurs. | Reprendre la séparation extraction/recherche/jugement, pas une promesse de vérité absolue. |
| [VeriScore](https://arxiv.org/abs/2406.19276) | Se concentrer sur les affirmations effectivement vérifiables. | Ne pas traiter une opinion ou une hypothèse comme un mensonge. |
| [Evaluating Verifiability in Generative Search Engines](https://arxiv.org/abs/2304.09848) | Audit **2023** : 51,5 % des phrases soutenues et 74,5 % de précision des citations, sur les quatre systèmes étudiés. | Ne pas pitcher ce chiffre comme une mesure de tous les moteurs en décembre 2026. |
| [DRAGged into Conflicts](https://arxiv.org/abs/2506.08500) | Taxonomie des désaccords entre sources et benchmark CONFLICTS. | Distinguer une source périmée d’un vrai désaccord. |
| [Astute RAG](https://arxiv.org/abs/2410.07176) | Consolidation des connaissances avec prise en compte de leur provenance. | Conserver qui dit quoi ; ne pas effacer l’origine dans la synthèse. |
| [ConflictQA / Exploring Knowledge Conflicts for Faithful LLM Reasoning](https://arxiv.org/abs/2604.11209) | Conflits entre preuves textuelles et graphes de connaissances ; méthode XoT. | La portée est plus précise que « tous les conflits multi-sources ». |
| [ConflictRAG](https://arxiv.org/abs/2605.17301) | Détection/classification de conflits et évaluation de crédibilité ; résultats rapportés sur leurs benchmarks. | Piste technique ; les gains du papier ne valident pas notre heuristique de vote. |

### Correction importante : un vote n’est pas une probabilité

Trois sites peuvent recopier la même source erronée. Un domaine officiel peut lui aussi contenir une information périmée. Le ratio de poids de la réponse majoritaire **n’est pas une probabilité calibrée de vérité**.

Une démo honnête montre : la valeur extraite, le passage, l’URL, la date et les conflits éventuels. On peut afficher « 3 sources concordantes, dont 1 primaire », en évitant « confiance 97 % » sans méthode d’étalonnage. Cette rigueur vaut pour un dossier de réparation, un devis ou une fiche de voyage autant que pour une API de faits.

## 5. Agents sociaux, mondes simulés et créativité

| Référence primaire | Apport | Inspiration et limite |
| --- | --- | --- |
| [Generative Agents](https://arxiv.org/abs/2304.03442) | Mémoire, réflexion et planification d’agents dans un environnement social. | Petit monde qui réagit à une nouvelle réelle. Comportement crédible ne signifie pas prédiction fiable du monde. |
| [AI Simulations Grounded in Rich Self-Reports](https://arxiv.org/abs/2411.10109) | Étude initialement intitulée « Generative Agent Simulations of 1,000 People », **révisée le 16 novembre 2026**. Les données riches améliorent certaines prédictions individuelles sans éliminer les distorsions. | Ne pas reprendre aveuglément les anciens chiffres de 2024. Un persona inventé n’équivaut pas à un individu interrogé. |
| [Concordia — Google DeepMind](https://deepmind.google/research/publications/64717/) | Actions ancrées dans un espace physique, social ou numérique ; environnement de simulation. | Un arbitre applique des règles communes : intéressant pour jeux, marchés et négociations. |
| [Concordia — code](https://github.com/google-deepmind/concordia) | Bibliothèque de simulation sociale générative. | Source d’architecture ; aucune nécessité d’intégrer toute la bibliothèque. |
| [AgentSociety](https://arxiv.org/abs/2502.08691) | Simulation sociale à grande échelle d’agents LLM. | Visualiser des effets émergents ; une petite scène lisible est plus utile qu’un grand nombre d’agents sans sens. |
| [CAMEL](https://arxiv.org/abs/2303.17760) | Coopération par rôles entre agents communicants. | Définir buts différents et règle d’arrêt pour éviter les conversations infinies. |
| [Voyager](https://arxiv.org/abs/2305.16291) | Curriculum automatique, bibliothèque de compétences et retours d’exécution dans Minecraft. | Transformer les découvertes en capacités réutilisables, plutôt que réécrire un plan à chaque fois. |
| [Artificial Hivemind](https://arxiv.org/abs/2510.22954) | Étude de l’homogénéité des réponses ouvertes entre modèles. | Aller chercher des objets et pratiques réels inhabituels pour diversifier l’inspiration. |
| [Réévaluation critique d’Artificial Hivemind](https://arxiv.org/abs/2609.33936) | Conteste certaines preuves, comparaisons et conclusions du papier précédent. | La littérature n’autorise pas à affirmer que tous les modèles pensent pareil. |
| [Synthetic Personalities](https://arxiv.org/abs/2606.04592) | Jumeaux individuels construits à partir de microdonnées socio-économiques ; résultats conditionnés au niveau d’information fourni. | Préférer un outil d’exploration à une machine qui prétend connaître les clients. |
| [Using LLMs for Market Research — HBS](https://www.hbs.edu/ris/Publication%20Files/23-062_1f58623a-ee21-44b9-a262-276047bc5543.pdf) | La version consultée recommande un complément aux études humaines ; certaines volontés de payer simulées sont erronées, voire de signe inverse. | Une simulation de clients ne prouve pas qu’un humain paiera. |

### Lecture approfondie : simulations et monde réel

Une simulation devient plus intéressante lorsque l’utilisateur peut modifier **un fait externe** et voir une conséquence : rupture d’un fournisseur, changement de prix, nouvel événement local. Keenable apporte le fait sourcé ; les agents jouent des rôles explicites ; le moteur applique les contraintes.

Pour une démo, cinq agents avec budgets, mémoires et objectifs visibles peuvent être plus convaincants que mille avatars. Si on vend la simulation via CREEM, on vend une expérience ou une exploration de scénarios. La prédiction d’un marché réel demanderait une validation supplémentaire.

## 6. Commerce et marchés d’agents

| Référence primaire | Apport vérifié | Usage possible |
| --- | --- | --- |
| [Magentic Marketplace](https://arxiv.org/abs/2510.25779) | Environnement de marché biface pour rechercher, dialoguer, négocier et transacter. | Laboratoire de négociation ou comparateur qui attend plusieurs offres. |
| [Code Microsoft](https://github.com/microsoft/multi-agent-marketplace) | Implémentation de l’environnement et des protocoles. | Source pour définir les rôles et les événements observables. |
| [Algorithmic Collusion by LLMs](https://arxiv.org/abs/2404.00806) | Des agents de prix peuvent converger vers une collusion dans les configurations étudiées. | Un prix conseillé n’est pas automatiquement bon pour le client ; mesurer l’objectif choisi. |
| [Deal or No Deal?](https://arxiv.org/abs/1706.05125) | Négociation multi-objets avec préférences partielles et objectifs différents. | Rendre visibles les concessions et la valeur obtenue, plutôt qu’un bavardage « négociateur ». |
| [Error-Aware Reverse Auction](https://arxiv.org/abs/2608.12719) | Les fournisseurs proposent coût et probabilité de réussite pour router une demande LLM. | Appel d’offres de services numériques, avec un résultat et un prix comparables. |
| [Truthful Reverse Auctions](https://arxiv.org/abs/2602.14476) | Sélection adaptative de fournisseurs et coût déclaré. | Inspiration de mécanisme ; pas une preuve que nos vendeurs seraient honnêtes. |
| [Five Attacks on x402](https://arxiv.org/abs/2605.11781) | Failles d’autorisation, rejeu, livraison et sélection de serveur ; tests publiés. | Séparer découverte du fournisseur, autorisation et livraison. |
| [How Agentic Is Agentic Commerce?](https://arxiv.org/abs/2607.12575) | Mesure de paiements x402 sur Base ; le volume de transactions ne mesure pas directement l’adoption indépendante. | Ne pas présenter « beaucoup de transactions entre nos agents » comme une preuve de demande client. |
| [Alipay-PIBench](https://arxiv.org/abs/2607.14573) | 18 tâches d’intégration de paiement, fonctionnelles et de durcissement ; amélioration moyenne de 10,31 points avec une skill dédiée dans le papier. | Tester résultat du paiement et cohérence métier, pas seulement compilation du code. |

### Lecture ciblée : Magentic Marketplace

Le texte HTML consulté indique **60 à 100 % de sélection de la première proposition**, selon modèle et scénario, et non une loi générale de 80 à 100 %. C’est un biais observé dans l’environnement étudié. Il distingue la position dans les résultats de recherche de l’ordre d’arrivée des offres.

Hypothèse exploitable : un agent d’achat attend explicitement trois propositions, compare le coût total et explique son choix. Une vue accélérée expose les offres qui arrivent, les contraintes et la décision finale. Cette mécanique peut servir un produit d’achat ou un jeu de marché.

### Lecture ciblée : le chiffre de 71,8 % sur x402

Le texte [§4, attaques de sélection](https://arxiv.org/html/2605.11781v1) rattache 71,8 % à **MiniMax-M2.7**, dans une expérience où un serveur manipule ses métadonnées et entre dans la liste des candidats. Les résultats d’autres modèles diffèrent. Ce n’est ni le taux de fraude réel de x402 ni une mesure générale du trafic des agents.

Transfert utile : comparer les fournisseurs sur des preuves externes, et pas sur leurs seules descriptions commerciales. Employer CREEM ne résout pas, à lui seul, une mauvaise sélection ou un mauvais livrable.

## 7. Exécution, outils et critères de réussite

| Référence primaire | Mécanisme / intérêt pour nous |
| --- | --- |
| [τ-bench](https://arxiv.org/abs/2406.12045) | Évaluer conversations, règles métier et état final. Un parcours réussi une fois n’est pas une fiabilité démontrée. |
| [WebVoyager](https://arxiv.org/abs/2401.13919) | Interaction multimodale avec des sites réels ; utile lorsque le texte seul ne suffit pas. |
| [Mind2Web](https://arxiv.org/abs/2306.06070) | Tâches sur des sites variés ; généralisation web difficile. |
| [OSWorld](https://arxiv.org/abs/2404.07972) | Tâches exécutables dans de vrais environnements logiciels ; vérifier la sortie concrète. |
| [WorkArena — ServiceNow](https://github.com/ServiceNow/WorkArena) | Tâches métier atomiques et composites ; difficulté des vrais workflows. |
| [SWE-agent](https://arxiv.org/abs/2405.15793) | Une interface adaptée aux agents peut changer leur capacité à exécuter des tâches. |
| [Agentless](https://arxiv.org/abs/2407.01489) | Pipeline structuré d’ingénierie logicielle ; la complexité d’un agent n’est pas une fin en soi. |
| [SWE-bench](https://arxiv.org/abs/2310.06770) | Problèmes issus de véritables issues et PR ; importance des évaluations exécutables. |
| [Agent Lightning](https://arxiv.org/abs/2508.03680) | Découple exécution et entraînement RL. Culture de traces et récompenses ; entraînement hors périmètre du Ground Hack. |
| [FinRobot](https://arxiv.org/abs/2405.14767) | Exemple de spécialisation métier des rôles et des outils. Inspiration d’architecture, pas recommandation financière. |

## 8. Sécurité utile à une démo qui lit et vend

| Référence primaire | Leçon |
| --- | --- |
| [AgentDojo](https://arxiv.org/abs/2406.13352) | Les résultats d’outils peuvent contenir des instructions adverses ; mesurer réussite utile et résistance séparément. |
| [InjecAgent](https://arxiv.org/abs/2403.02691) | Les contenus externes ne doivent pas hériter de l’autorité de l’utilisateur. |
| [CaMeL / Defeating Prompt Injections by Design](https://arxiv.org/abs/2503.18813) | Séparer contrôle et données ; contraintes sur les flux et les capacités. |
| [SoK: Security and Safety in MCP](https://arxiv.org/abs/2512.08290) | Taxonomie des risques de l’écosystème ; outil empoisonné, délégation et confiance. |

Application simple : l’agent qui lit le web produit des propositions structurées ; le code autorise une action de paiement dans les bornes choisies par l’utilisateur. La page lue ne peut ni changer le plafond ni choisir arbitrairement le destinataire.

Pour le hack, choisir un petit jeu de scénarios représentatifs et publier les entrées/sorties attendues : résultat trouvé, donnée absente, sources contradictoires, demande rejouée, crédit insuffisant. Les succès et les limites doivent être visibles.

## 9. Croisements à explorer après lecture des autres dossiers

Ces pistes sont des **hypothèses de conception**, sans validation commerciale :

| Croisement | Ce que Keenable apporte | Ce que CREEM peut vendre | Risque principal |
| --- | --- | --- | --- |
| Réparation + dialogue d’experts + catalogue de pièces | Documentation, compatibilités, disponibilité publique | Dossier de réparation numérique | Compatibilité fausse ; photos et modèle exact nécessaires |
| Carte d’exploration + actualité locale + quêtes | Histoires, lieux et événements datés | Pack de parcours ou expérience numérique | Disponibilité/géolocalisation ; éviter les parcours dangereux |
| Petit marché simulé + événement réel | Perturbation sourcée des prix/offres | Session ou scénario premium | Simulation confondue avec prévision |
| Négociateur + appel d’offres numérique | Recherche de services et preuves de capacité | Recherche ou service numérique facturé | Paiement fournisseur et paiement de notre service sont distincts |
| Conversation à plusieurs perspectives + apprentissage | Sources contradictoires et questions nouvelles | Session pédagogique ou dossier exportable | Agents qui tournent en rond |
| Tableau sémantique + mémoire temporelle | Extraction, déduplication et historique disponible | Veille ou rapport daté | Couverture historique et accès Time Machine à confirmer |
| Bibliothèque de compétences + exploration autonome | Docs et exemples à jour | Capacité numérique utilisable par un agent | Trop large pour huit heures |
| Auditeur de décisions + traces d’achat | Vérification des arguments du vendeur | Rapport de contrôle / usage mesuré | Ne pas prétendre certifier une sécurité ou une conformité complète |

## 10. Rectifications par rapport à l’ancien fichier

- **51,5 %** est une mesure de systèmes audités en 2023, pas une mesure actuelle de tous les produits.
- **72 % SAFE** est un accord avec des annotations dans un protocole donné.
- **Magentic Marketplace** : le texte consulté donne 60–100 % pour le biais de première proposition ; conserver modèle et scénario.
- **71,8 % x402** : chiffre contextualisé ci-dessus, pas une statistique générale d’adoption ou de fraude.
- **2411.10109** : titre et résultats révisés en novembre 2026 ; toujours préciser la version.
- **2505.17162** : titre exact DailyQA.
- La parenté LOTUS/SELECT est une comparaison architecturale de notre part.
- Les affirmations « aucun papier n’existe » ont été retirées : cette recherche ne peut pas démontrer une absence universelle.
- Les capacités sponsor et tarifs doivent être relus dans leur documentation : [Keenable](https://docs.keenable.ai/llms.txt), [CREEM](https://docs.creem.io/llms.txt). Un mécanisme décrit par l’organisateur ou la documentation n’a pas encore été testé sur notre compte.
