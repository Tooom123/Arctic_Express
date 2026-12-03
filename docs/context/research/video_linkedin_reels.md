# Vidéos, LinkedIn et Reels — enquête pour Arctic Express

Collecte : **2 décembre 2026**. Axe exécuté avec le skill Agent Reach et repli web lorsque les commandes natives ne pouvaient pas joindre Internet. Voir le [journal des 116 recherches](video_queries.md).

## Ce que cette enquête établit

**116 requêtes distinctes soumises**, recherches générales puis suivi de pistes nommées ; **28 URL soumises à ouverture**, en plus des résultats développés renvoyés par le moteur. Il ne s'agit pas de 116 projets vérifiés. Les sources ci-dessous permettent de distinguer prix officiels, déclarations de participants et idées d'adaptation.

- **YouTube** : descriptions et métadonnées indexées accessibles. Le téléchargement de sous-titres par `yt-dlp` a échoué sur une erreur DNS. **Aucune transcription complète ni aucun visionnage intégral ne sont revendiqués.**
- **LinkedIn** : plusieurs posts publics et commentaires lisibles ; les carrousels et vidéos joints n'ont pas été visionnés. Les indications « il y a X mois » varient entre index et ouverture : elles ne constituent pas une date fiable de hackathon.
- **Instagram Reels** : les recherches ciblées n'ont produit aucun Reel exploitable. Aucune conclusion sur leur contenu ou leur viralité.
- Les compteurs YouTube ci-dessous sont **ceux de la réponse indexée consultée le 2 décembre**, avec un crawl parfois ancien. Ce ne sont pas des compteurs live.
- « Pourquoi c'est intéressant » désigne notre analyse. Les organisateurs n'ont généralement pas publié les raisons détaillées de leur vote.

## 1. Démos à étudier en priorité

### 1. GibberLink — changer soudainement de mode de communication

**Prix confirmé** : Global top prize, ElevenLabs Worldwide Hackathon 2025, annonce du 28 février 2025. Boris Starkov et Anton Pidkuiko. Deux agents commencent une réservation d'hôtel en anglais, se reconnaissent comme machines puis utilisent ggwave. La description du créateur explique le protocole ; elle ne prouve pas une langue inventée spontanément par les modèles.

**Vidéo** : [démo du créateur, publiée le 23 février 2025](https://www.youtube.com/watch?v=EtNagNezo8w). Réponse indexée : environ **14,2 M de vues**, 292 K likes. [Prix officiel](https://elevenlabs.io/blog/announcing-the-winners-of-the-elevenlabs-worldwide-hackathon).

**Mécanique transférable** : une transition immédiatement perceptible. Dans notre produit, faire passer une conversation à un contrat de service facturable, avec prix et preuve affichés, pourrait donner un moment tout aussi lisible. Ce rapprochement ne démontre ni sa faisabilité ni son originalité.

### 2. Sentinel — une conversation débouche sur une action urgente

**Prix confirmé par l'organisateur** : gagnant mondial d'une autre édition ElevenLabs Worldwide Hackathon, équipe de Sydney : Jason, Nalin, Andrew et Von. Agent vocal d'assistance aux équipes de secours. La page officielle de présentation décrit des conseils d'urgence en temps réel.

**Sources** : [annonce ElevenLabs sur LinkedIn](https://www.linkedin.com/posts/elevenlabsio_the-elevenlabs-worldwide-hackathon-brought-activity-7406984068745080832-qzdx), [showcase officiel](https://elevenlabs.io/events/elevenlabs-summit/ldn-26/resource/hackathon-demo), [vidéo publiée le 27 mars 2026](https://www.youtube.com/watch?v=qAgHGJ9-3YE), environ 2 028 vues et 66 likes dans l'index. Le titre mentionne un build en trois heures.

**Mécanique** : l'agent traite une situation concrète pendant que le public comprend l'enjeu. Pour Arctic, mieux vaut transposer cette structure à un service moins critique, par exemple une recherche de solution à une perturbation de voyage. Le prototype de secours n'est pas une validation médicale.

### 3. Cart-to-Kitchen — partir de ce que l'utilisateur possède déjà

**Prix confirmé** : grand prix GKE Turns 10 Hackathon, Amie Wei ; annonce Google du **2 décembre 2025**. L'assistant analyse le panier de courses et propose des recettes ; il associe Gemini, GKE, ADK et A2A.

**Sources** : [palmarès officiel Google](https://cloud.google.com/blog/topics/developers-practitioners/winners-and-highlights-from-gke-hackathon), [interview Google for Developers du 9 décembre 2025](https://www.youtube.com/watch?v=GyA6qcvGmFI), environ 1 822 vues et 16 likes dans l'index. [Récit de la créatrice](https://medium.com/@amiewei/agentic-ai-on-gke-the-cart-to-kitchen-assistant-e4f0eaa778a1).

**Mécanique** : inverser la recherche. Au lieu de demander « que veux-tu acheter ? », observer l'inventaire existant et proposer le petit complément qui permet un résultat. Keenable pourrait documenter ces compléments ; le service de planification pourrait être vendu par CREEM.

### 4. Cue — retirer l'écran pour rendre l'action plus simple

**Prix confirmé** : Disability Tech Hackathon 2026. App et deux bracelets indiquant un trajet par vibrations. L'organisateur décrit une conception pour les besoins de personnes ayant des handicaps invisibles ; la fondation partenaire confirme la victoire.

**Sources** : [retour Elsass Foundation](https://www.elsassfonden.dk/en/news/partnership/guidance-wristbands-and-app-for-speech-difficulties-new-tech-solutions-developed-in-a-weekend/), [cas organisateurs](https://disabilitytech.dk/hackathon-en/hackathon-cases-en/), [highlights YouTube du 27 mars 2026](https://www.youtube.com/watch?v=-mmMcbR10nc), [site du projet](https://cuepath.app/).

**Mécanique** : remplacer un tableau de données par une indication utile au bon moment. Recherche web → choix documenté → une action simple. Le hardware serait une forte contrainte dans nos huit heures ; la leçon d'interface reste pertinente.

### 5. GranTelly / GIMY — deux publics, deux interfaces

**Prix confirmé par EPIC Connector** : champion **Application Track**, UCWS Singapore 2026, Markus Foo et Zhong Eating. Petit appareil pour une personne âgée, Telegram pour sa famille ; deux agents facilitent les échanges.

**Sources** : [palmarès organisateur](https://www.linkedin.com/posts/epic-connector_hackathon-singapore-ucws2026-activity-7478975878266298368-cdYX), [repo de l'équipe](https://github.com/mksf11e/GranTelly/).

**Limite importante** : le repo se présente explicitement comme un squelette de démonstration nettoyé, avec flux local simulé ; il n'expose pas le système privé complet. Sa licence ne permet pas de présumer une réutilisation libre.

**Mécanique** : le bénéficiaire et le payeur n'ont pas besoin de la même interface. Pour Arctic, un membre de la famille pourrait financer un service documenté par Keenable et facturé avec CREEM, sans imposer un dashboard à son bénéficiaire.

### 6. ReelTake — l'économie des créateurs au-delà de la création de contenu

**Prix confirmé par Xero** : Productivity Powerhouse à Londres 2026, Katie Hill et Arad Soutehkeshan ; **3 000 £**. Le participant rapporte aussi Best use of Make. L'app transforme les relevés de billetterie de cinémas en factures pour distributeurs indépendants, en appliquant les répartitions de recettes.

**Sources** : [retour officiel Xero du 29 septembre 2026](https://devblog.xero.com/the-summer-of-xero-developer-london-denver-and-the-rise-of-the-builder-42e0b0893a8d), [post de l'équipe](https://www.linkedin.com/posts/arad-soutehkeshan_big-weekend-my-teammate-and-i-took-home-activity-7480885179151003648-IktT), [démo indiquée par l'équipe](https://lnkd.in/edn74yG8), [code indiqué par l'équipe](https://lnkd.in/eq3PEFxZ). Les deux liens courts n'ont pas été résolus ici.

**Mécanique** : un document banal devient de l'argent récupérable. Piste de croisement : un service de veille sur les projections, licences ou revenus manquants d'un créateur. CREEM doit vendre le service ; sa capacité à effectuer des répartitions ou reversements spécifiques reste à vérifier dans la documentation.

### 7. Due diligence juridique facturée au résultat

**Prix déclaré par la participante** : première place d'un hackathon organisé avec Ingram Technologies, Stripe et Commons Hub Brussels, **10 000 € de crédits Dat1**. Le nom exact de l'événement et la date restent à établir.

L'équipe détecte les risques d'un contrat, montre un aperçu puis déverrouille le rapport après paiement. Le prix dépend de la gravité détectée. [Post de Nia Khechikashvili](https://www.linkedin.com/posts/niakhech_hackathon-winning-ai-activity-7398088492951654400-SRpL).

**Mécanique** : prévisualiser une valeur avant paiement. **Problème d'incitation** : facturer davantage quand l'IA annonce davantage de risques peut encourager la surdétection. Pour notre track, préférer des unités contrôlables et expliquer les faux positifs.

### 8. QualiFind — les données publiques dispersées deviennent une décision personnelle

**Prix déclaré par la participante** : première place à un Claude Community Hackathon, Chicago. Prototype annoncé en environ quatre heures. Combine logements abordables, éligibilité et contexte de vie : transports, écoles, commerces, proches.

[Post détaillé de Delores Hanson](https://www.linkedin.com/posts/delores-hanson_recently-i-had-the-chance-to-build-with-an-activity-7496193082418278400-WDIl).

**Mécanique** : ne pas se limiter à filtrer un catalogue ; joindre des données qui répondent à « puis-je réellement vivre ici ? ». Keenable semble naturellement utile pour collecter les informations publiques. Le client payant le plus plausible doit être recherché : association, employeur ou gestionnaire, sans supposer que le ménage paiera.

### 9. Destia — rendre visibles les lieux absents des grands annuaires

**Prix confirmé par l'organisateur** : gagnant du premier Built in Baltics Hackathon, Alex Farlander. Onze équipes, sept heures selon l'annonce. Voicebot de découverte des petites destinations rurales baltes, avec une aide à la mise en visibilité des acteurs locaux.

[Annonce Built in Baltics](https://ee.linkedin.com/company/built-in-baltics). La page agrège plusieurs posts ; le résultat est identifiable dans la publication annonçant Destia, mais aucun repo ou lien de démo fiable n'a été trouvé.

**Mécanique** : rechercher la « longue traîne » plutôt que les adresses déjà évidentes. La présence de CREEM parmi les soutiens ne prouve pas que le projet gagnant l'utilisait.

### 10. Maintenance immobilière — de l'email au rendez-vous

**Victoire déclarée**, catégorie et événement exact non établis : Dante Kakhadze et Arjun Chidambaram disent avoir gagné un hackathon YC. Email du locataire → recherche du réparateur → négociation téléphone/SMS → rendez-vous et paiement, avec suivi des garanties.

[Post de Dante](https://www.linkedin.com/posts/dante-kakhadze_just-won-my-first-y-combinator-hackathon-activity-7462204799422328832-Dlab).

**Mécanique** : associer recherche, coordination et clôture financière dans un seul incident. La démo publique et le repo n'ont pas été identifiés ; ne pas assimiler le récit à un parcours intégralement testé.

## 2. Autres projets concrets découverts

| Projet | Prix et niveau de preuve | Fonctionnement utile / source |
| --- | --- | --- |
| **SmartCart / App4It** | **1er VC Big Bet Challenge** selon la source organisateur indexée [Hack-Nation](https://www.linkedin.com/posts/hack-nation_hacknation-vcbigbet-startups-activity-7435812080491839488-gDiE) ; pas un grand prix global établi | Description d'un événement → liste de fournitures → contacts de commerçants pour remises ou sponsoring ; voix possible. [Équipe](https://www.linkedin.com/posts/ssimeunovic_this-weekend-was-a-surreal-experience-team-activity-7426538572804931584-DocH). |
| **Procure-OS** | Première place locale Mumbai + prix n8n et Blackbox, déclarés par l'équipe ; ne pas confondre avec victoire mondiale | Contexte de commande injecté dans un agent vocal, négociation anglais/hindi, validation et escalade. [Rahil K.](https://www.linkedin.com/posts/rahilk9_11wwh-elevenlabs-n8n-activity-7405520090831597569-m3mc). |
| **Keyrus procurement assistant** | Première place, Agentic AI Partner Hackathon 2026 ; organisateur et équipe | Demande en langage naturel, contrôles de politique, approbation, exécution et statut. [Andy Cooper / Alteryx](https://www.linkedin.com/posts/andygcooper_keyrus-winning-tthe-alteryx-hagathon-2026-activity-7483186429666332673-b60h). |
| **Procurement unchAIned** | Premier prix déclaré, Turin, 21 mars ; année à confirmer | Agents sourcing, certifications, risque de transport et rapprochement facture/bon de commande ; humain approuve. [Pranav Tripathi](https://www.linkedin.com/posts/pranav-tripathi-6a43a1256_unchained-hackathon-bip-activity-7499959328657895425-pnAg). |
| **Gloving Community** | Deuxième prix déclaré, Anthropic × TUM.ai Christmas Hackathon | Commande vocale de petites fournitures de chantier ; **l'auteur reconnaît que la démo complète n'a pas marché**. [Flamur M.](https://www.linkedin.com/posts/flamur-maliqi_hackathon-tumai-anthropic-activity-7406290141763502080-UPLr). |
| **HouseSync** | Première place déclarée, Entrepreneurs Durham × DUCS, quatre heures | Compatibilité entre colocataires et logements selon budget, lieu et mode de vie ; portail bailleur. [Xin Jie Lim](https://www.linkedin.com/posts/xinjie413_really-happy-to-share-that-our-team-won-1st-activity-7439833886953533440-fDxC). |
| **Clover Insurance** | 25 000 $ remportés, déclaration du créateur ; rang non précisé | Modèle du monde pour anticiper les mouvements d'un robot et arrêter une action dangereuse. [Aadil Sengupta](https://www.linkedin.com/posts/aadil-sengupta-9a0789165_won-25k-at-the-felicis-fellows-hackathon-activity-7471675456715399168-dH-z). |
| **VooDo** | Première place HackAgents BIU 2026, repo et post de l'équipe ; université confirme un palmarès | Support informatique par capture d'écran, résolution ou guidage, limites d'actions et arrêt physique. [Repo](https://github.com/VooDo-AI/VooDo), [équipe](https://www.linkedin.com/posts/yarden-carmi_ai-hackathon-agents-activity-7461456692942151680-3IBS). |
| **NeroFashion** | Prix régional Amérique latine GKE, confirmé Google et Devpost | Essayage par image, descriptions accessibles, recommandations. **MCP indiqué comme étape future, pas livré au hack.** [Fiche équipe](https://devpost.com/software/neroai). |
| **CardOS** | Prix régional Amérique du Nord GKE, confirmé Google | Pré-approbation de crédit par plusieurs agents à partir des dépenses. [Palmarès Google](https://cloud.google.com/blog/topics/developers-practitioners/winners-and-highlights-from-gke-hackathon). |
| **Kite** | The Vibe Integrator, Xero Londres 2026, 3 000 £, confirmé Xero | Analyse les impayés et prépare les relances ; humain valide chaque envoi. [Xero](https://devblog.xero.com/the-summer-of-xero-developer-london-denver-and-the-rise-of-the-builder-42e0b0893a8d). |
| **Customer Compass** | The Cash Flow Accelerator, Xero Londres 2026, 3 000 £, confirmé Xero | Données comptables → actions clients/revenus prioritaires → messages préparés. [Xero](https://devblog.xero.com/the-summer-of-xero-developer-london-denver-and-the-rise-of-the-builder-42e0b0893a8d). |
| **Hugo Tour Guide** | Premier prix de l'édition en ligne ElevenLabs 2025, confirmé | Guide vocal géolocalisé, itinéraires et explications culturelles. [Organisateur](https://elevenlabs.io/blog/announcing-the-winners-of-the-elevenlabs-worldwide-hackathon). |
| **Pep** | Deuxième prix en ligne ElevenLabs 2025, confirmé | Coach de rééducation voix et vision ; prototype, aucune efficacité clinique déduite. [Organisateur](https://elevenlabs.io/blog/announcing-the-winners-of-the-elevenlabs-worldwide-hackathon). |
| **Agent SFX** | Troisième prix en ligne ElevenLabs 2025, confirmé | Lit scènes Godot et captures pour générer voix et bruitages. [Organisateur](https://elevenlabs.io/blog/announcing-the-winners-of-the-elevenlabs-worldwide-hackathon). |
| **Think³** | Gagnant WFEO Hackathon 2026, chaîne officielle | Lampadaires combinant renouvelables, stockage et capteurs contre la chaleur ; finale le 4 mars à Jakarta selon la description. [Vidéo du 6 mars](https://www.youtube.com/watch?v=FFi3f8bqbB8). |
| **Eternals Innovation** | Gagnant SustainabilityHACK 2024, chaîne MIT HK | Culture d'algues sur déchets de bois de construction pour usages côtiers. [Highlights MIT Hong Kong](https://www.youtube.com/watch?v=xwg2210D610). |
| **DocTongue** | Titre officiel « Hackathon Winner », MIT AI + Education Summit 2024 ; rang non établi | [Vidéo MIT du 6 août 2024](https://www.youtube.com/watch?v=hoqrmggKcpU). Fonctionnement insuffisamment documenté dans les résultats accessibles : pas de mécanisme inventé. |
| **Beyond Pixels / MUGEN** | Titre « SEED Hackathon 2025 Winner », déclaration vidéo | Détection multimodale de deepfakes. [Démo du 22 novembre 2025](https://www.youtube.com/watch?v=6V_0V7Gthls). Rang et organisateur à confirmer. |
| **Food safety / Kizen** | Projet présenté comme gagnant par Kizen | Orchestration agentique pour sécurité alimentaire ; détail insuffisant pour extrapoler. [Vidéo du 23 septembre 2026](https://www.youtube.com/watch?v=rfSb324bRkw). |
| **Capgemini SharePoint Agents** | Catégorie SharePoint Agents, confirmé chaîne Microsoft | Recherche dans les matériaux spécifiques du client ; la description donne **11:56** comme début de démo. [Vidéo du 29 avril 2025](https://www.youtube.com/watch?v=BXz-N989BbM). |
| **Blind_Lounge** | Première place Pi Hackathon 2025, organisateur | Réseau social où l'identité est révélée après accord mutuel ; utile pour étudier une interaction à dévoilement progressif. [Short officiel du 12 décembre 2025](https://www.youtube.com/watch?v=-v8JNH86N-U). |

## 3. UCWS et Solo.io : prix exacts, rôles séparés

### UCWS Singapore 2026

[Publication du palmarès par EPIC Connector](https://www.linkedin.com/posts/epic-connector_hackathon-singapore-ucws2026-activity-7478975878266298368-cdYX).

| Projet | Distinction établie | Ce qu'on sait |
| --- | --- | --- |
| **re-forge** | Champion Skill Track | Travail à spécification et mémoire partagées entre agents. Le créateur rapporte treize conflits résolus ; chiffre non reproduit. [Post](https://www.linkedin.com/posts/s-akash-project-gia_ucws2026-hackathon-aiagents-activity-7480404597979656192-HliY). |
| **Marsham Edge** | Champion Agent Track | Agents ingestion, détection et synthèse sur séries temporelles industrielles. [Repo équipe](https://github.com/MJDemarcus/marsham-edge), [démo annoncée](https://liguard.streamlit.app). Ne pas traiter les scores marketing comme benchmark indépendant. |
| **GranTelly** | Champion Application Track | Interface physique familiale ; détail plus haut. |
| **Game Studio ControlPlane / STUDIO OS** | Deep Research — Best Use Case | Distinction confirmée ; fonctionnement précis non établi. |
| **Argus** | Deep Research — Best Technical Implementation | Chaoqi Luo ; fonctionnement précis non établi. |
| **Bet Decoder** | Deep Research — Best Reasoning Transparency | Henry ; mécanisme précis non établi. Le titre ne suffit pas pour conclure à un produit de paris. |

**Correction utile** : le participant re-forge parle de première place et Golden Skill Award ; la source organisateur permet surtout de confirmer une victoire **de track**, pas un grand prix unique.

### Solo.io MCP & AI Agents, février–avril 2026

[Palmarès officiel du 6 mai 2026](https://www.solo.io/blog/celebrating-the-winners-of-the-2026-hackathon-for-mcp-ai-agents). Les projets sont publics et le billet contient les liens GitHub.

| Projet / auteur | Distinction exacte | Mécanique |
| --- | --- | --- |
| **Frugalia**, Salvador Arreola | Building Cool Agents — gagnant | Détecter, analyser et corriger le gaspillage Kubernetes. |
| Plateforme clinique, Oswaldo Gomez | Building Cool Agents — runner-up | Fédérer des serveurs MCP pour interroger MIMIC-IV. |
| Inventaire multicluster, Denys Vasyliev | Explore agentregistry — gagnant | Inventaire d'infrastructure IA Kubernetes. |
| **kagent_vision**, équipe John Capobianco | Starter — gagnant | Webcam, images/vidéos augmentées, mode ASL. |
| **kagent-dotnet**, Massimo Crippa | Starter — runner-up | Interopérabilité Microsoft Agent Framework et A2A. |
| Contributions **agentgateway**, Kevin Cao, Yitaek Hwang, Jaden Lee | Open Source Contributions — gagnants | Identité, télémétrie, fournisseurs ; neuf PR selon l'organisateur. |
| Gouvernance MCP, Huzefa Hamdard | Secure & Govern MCP — gagnant | Score de posture et analyse de risque. |
| **MCP.STORE**, Mehmet Hilmi Emel | Secure & Govern MCP — runner-up | E-commerce avec authentification et autorisation au protocole. |

## 4. Ce que les commentaires apportent vraiment

- **ReelTake** : plusieurs commentaires expriment un besoin et souhaitent un suivi vers une application publiée ; c'est un signal qualitatif, pas une vente ni une étude de marché.
- **Clover Insurance** : un commentaire demande explicitement une démo. Le prix annoncé et les félicitations ne prouvent pas que le public a testé le produit.
- **Procurement unchAIned** : un commentaire insiste sur l'expérience utilisateur et la lisibilité des résultats. L'orchestration devient peu convaincante si son travail reste invisible.
- **QualiFind** : l'auteure raconte le témoignage d'un participant dont la famille aurait eu besoin de ce type d'outil. C'est un récit rapporté, pas un entretien vérifié séparément.
- **Gloving Community** : l'aveu d'une démo ratée montre pourquoi il faut distinguer une idée primée d'un système dont le parcours fonctionne.

## 5. Croisements à apporter à la synthèse

Ces pistes sont **des hypothèses d'adaptation**, non des produits validés. La faisabilité exacte CREEM/Keenable doit être confrontée à leurs docs.

| Assemblage | Résultat envisageable | Recherche Keenable au cœur | Transaction CREEM au cœur | Risque à tester |
| --- | --- | --- | --- | --- |
| Cue + QualiFind + Destia | Un séjour réellement compatible avec des besoins précis | Accessibilité, transports, horaires, lieux moins connus, preuves datées | Achat d'un itinéraire documenté / crédits de préparation | Ne pas garantir une accessibilité non confirmée. |
| ReelTake + Agent SFX | Assistant qui recherche les conditions d'exploitation d'une création et prépare sa monétisation | Festivals, plateformes, licences, conditions publiques | Vente d'un dossier ou service ; splits si API confirmée | Droits et rapprochements de revenus difficiles. |
| SmartCart + Cart-to-Kitchen | « Organise ce dîner / meetup avec ce qu'on a déjà » | Compléments disponibles et prix sourcés | Pack d'organisation acheté puis livré | CREEM facture notre service, pas nécessairement les courses d'un tiers. |
| VooDo + maintenance immobilière | Incident → diagnostic → sources et prestataires → plan d'intervention | Docs à jour, garanties, qualifications publiques | Service de diagnostic/recherche payé | Action sur une machine ou commande réelle hors du MVP. |
| Frugalia + due diligence au résultat | Agent qui trouve une économie vérifiable et vend son plan d'action | Prix concurrents, conditions et historique public | Rapport facturé avec unité et prix explicites | Mesurer économie potentielle vs économie réalisée. |
| GranTelly + Destia | La famille achète une expérience locale adaptée pour un proche | Activités concrètes, disponibilité et informations accessibles | Achat d'une préparation d'expérience | Données privées, dépendance hardware. |
| MCP.STORE + GibberLink | Deux agents passent d'une demande vague à une offre vendue et consommée | Offre fondée sur une recherche externe sourcée | Produits/crédits et paiement de test visibles | Le paiement doit être autorisé ; pas de capacité de wallet autonome supposée. |

Le motif le plus intéressant dans cette collecte est **la jonction entre une donnée dispersée et un résultat concret** : habiter, réparer, organiser, être payé, se déplacer. Pour le main track, la question décisive reste : quelle recherche fait assez gagner de temps ou change assez une décision pour que son résultat soit acheté ?


## Mise à jour après approfondissement

Voir [la lecture concurrentielle](competitors_deep.md) : repo Procure-OS retrouvé, ERP simulé et fournisseur joué par un opérateur ; catégorie SmartCart confirmée. Pour toutes les adaptations, [les contraintes CREEM/Keenable](sponsor_feasibility.md) priment sur une hypothèse de marketplace, de paiement de biens physiques ou de fonds transférables.
