# Projets, usages et signaux sur X, Reddit et les communautés

> Recherche du 2 décembre 2026. **107 requêtes web distinctes réellement exécutées**, plus lectures de pages, repos et commentaires. Journal : [research/social_queries.md](research/social_queries.md). Ce document distingue popularité mesurée, témoignages et simple inspiration. Les rapprochements avec notre main track sont des hypothèses produit, pas des résultats établis.

## 1. Ce que la recherche change

La piste « faits vérifiés vendus aux agents » reste possible, mais les sources explorées ne justifient pas de s'y enfermer. Plusieurs mécaniques beaucoup plus visuelles émergent : **révéler progressivement un monde, transformer un dessin en objet fonctionnel, ressusciter un objet abandonné, conserver ce qui disparaît, faire décider une communauté, identifier un objet puis trouver la prochaine action**.

Une analyse de r/SideProject publiée par son auteur porte sur les soumissions du 1er janvier au 13 septembre 2026 : environ **230 000 posts bruts**, dont **90 758 projets classifiés** selon son repo. L'auteur rapporte une médiane d'un upvote et cite parmi les projets qui attirent l'attention un fond d'écran suivant la tête, une défense anti-pigeons et une carte de promenade avec brouillard de guerre. **Ce sont les résultats déclarés d'une analyse indépendante, non un audit reproduit ici.** Le nombre de posts bruts n'est pas le nombre de projets. [Discussion et réactions](https://www.reddit.com/r/SideProject/comments/1wfoj1r/nobody_asked_for_this_but_this_is_what_a_side/), [code et méthode](https://github.com/siropkin/side-project-census).

Le commentaire le plus utile de cette discussion : publier un projet dans un flux saturé ne constitue pas à lui seul une distribution. Pour nous, cela renforce l'intérêt d'une démo immédiatement lisible, tout en rappelant que **la traction ne rapporte pas de points au Ground Hack**.

## 2. Méthode et limites d'accès

- Skill Agent Reach lu et appliqué pour choisir les canaux. Le binaire Twitter n'est pas installé. Reddit CLI est installé, mais sa recherche échoue sur la résolution DNS.
- Repli effectif : recherche web sur des URL publiques X/Reddit, GitHub, pages officielles et quelques index communautaires. **Pas d'accès natif exhaustif aux timelines, likes, vidéos ou commentaires.**
- Un résultat indexé peut être ancien, incomplet ou ne pas respecter strictement le filtre de domaine demandé. Les résultats de recherche ne sont donc pas assimilés à une vérification complète.
- Les métriques ci-dessous sont celles affichées dans la page ou son index lors de cette session du 2 décembre. Elles ne prouvent ni clients payants, ni utilisateurs actifs, ni absence de manipulation.
- GitHub donne une preuve de l'existence et de la mécanique d'un projet ; les étoiles donnent un signal d'intérêt technique, pas une preuve de demande.
- Ce fichier couvre le volet communautés et projets. Les recherches vidéo/LinkedIn/Reels approfondies et les gagnants précis ont leurs volets séparés.

## 3. Banque de projets : mécaniques visuelles et sociales

| Projet / source | Fait établi ou signal observé | Mécanique à retenir | Transfert possible à explorer |
| --- | --- | --- | --- |
| **GibberLink** — [repo des auteurs](https://github.com/PennyroyalTea/gibberlink) | Démo de février 2025 ; environ 4,9k étoiles affichées. Les auteurs décrivent un prix ElevenLabs × a16z et fournissent démo et reproduction. | Deux agents passent de la parole à ggwave, sur instruction, quand ils se reconnaissent. La transformation s'entend immédiatement. | Un changement de mode visible : agents discutent, vérifient les offres web, puis une transaction autorisée déclenche l'action. |
| **tldraw Make Real** — [récit du créateur, 18 novembre 2023](https://tldraw.dev/blog/make-real-the-story-so-far) | Le créateur rapporte plus de 10k étoiles en deux semaines pour le projet draw-a-ui initial et des vidéos/TikToks d'utilisateurs. | Dessin → site fonctionnel → annotations sur le résultat → nouvelle version, dans le même canvas. | Dessiner une boutique ou une offre ; rechercher les composants réels via Keenable et rendre les produits numériques achetables via CREEM. |
| **Screenshot to Code** — [repo](https://github.com/abi/screenshot-to-code) | Repo indexé à environ 81,5k étoiles ; entrée image ou capture vidéo et génération de frontend. | Avant/après très compréhensible ; référence visuelle plutôt que long prompt. | Partir d'une photo d'objet, d'un panier ou d'une facture et produire une offre numérique documentée. Ne pas recopier une marque. |
| **Internet Roadtrip** — [jeu officiel](https://neal.fun/internet-roadtrip/), [présentation du mécanisme](https://en.wikipedia.org/wiki/Internet_Roadtrip) | Expérience lancée le 6 mai 2025 ; une communauté choisit la direction d'une même voiture Street View. | Une action minuscule partagée fait avancer une histoire commune. | Une expédition web collective avec budget, achats de dossiers ou déblocage d'étapes ; le paiement doit servir une valeur réelle. |
| **Cursor Camp** — [résumé X indexé](https://x.com/i/trending/2049584117696573800), [site créateur](https://neal.fun/) | Annonce le 29 avril 2026 selon les sources indexées. Le résumé X décrit un camp où les curseurs interagissent. | Le curseur devient personnage ; présence collective sans onboarding lourd. | Agents et humains se déplacent dans un marché de connaissances, voient les recherches et échangent des livrables. Popularité exacte non revérifiée nativement. |
| **Walksy** — [post et commentaires du créateur, 18 mai 2026](https://www.reddit.com/r/SideProject/comments/1th0sva/my_wife_and_i_built_a_fogofwar_walking_app/) | +229 votes dans l'index. Le créateur décrit brouillard de guerre, lieux à collectionner, progression en arrière-plan et données OpenStreetMap. | Transformer une promenade ordinaire en exploration persistante. | Un jeu d'enquête local alimenté par sources actuelles Keenable ; CREEM vend des parcours numériques ou packs de quêtes. |
| **FOG** — [site officiel](https://fogofwarmap.com/) | Le site affiche achat unique à 5,99 USD et revendique plus de 1 200 nouveaux marcheurs/mois. Chiffre éditeur non audité. | Carte qui se révèle, collection, progression ; message commercial « pas d'abonnement ». | Explorer une tarification à l'unité adaptée à un besoin occasionnel plutôt qu'un abonnement automatique. |
| **Fond d'écran suivant la tête** — [copie du fil Reddit](https://redditrebuilt.com/Thread/1rs969i) | Copie datée du 13 mars 2026 affichant 2,4k votes et 217 commentaires. Source secondaire, compteurs non vérifiés sur Reddit natif. | Le spectateur comprend l'illusion en une seconde par un mouvement physique. | Concevoir un résultat dont le comportement constitue la preuve ; pour un comparateur temporel, faire bouger un curseur de date change réellement les offres. |
| **Défense anti-pigeons** — [couverture et lien vers l'auteur Reddit](https://www.dexerto.com/entertainment/man-creates-ai-pigeon-defence-system-that-sprays-birds-with-water-3365411/) | Couverture d'un système caméra + détection + eau. Pas de métrique native vérifiée dans cette session. | Problème trivial, réalisation technique disproportionnée, résultat visible. | Choisir un problème personnel précis et une action finale concrète ; ne pas construire le hardware avant l'événement. |
| **Radio Garden** — [site](https://radio.garden/) | Le site sert une expérience de radios sur globe ; l'interface exige JavaScript et n'a pas été jouée via le lecteur web. | Une géographie familière devient interface de découverte. | Carte de savoir-faire, archives ou scènes musicales où chaque point ouvre un dossier sourcé et un produit numérique. |
| **WindowSwap** — [site](https://www.window-swap.com/), [index décrivant l'offre](https://furtherindex.com/discover/windowswap/) | Le site est accessible mais sans texte exploitable par le lecteur ; l'index décrit des vidéos de fenêtres et un accès payant aux favoris/playlists. | Voyager par un détail intime et banal plutôt qu'un catalogue touristique. | Découverte d'un lieu par ses petits récits, puis achat d'un guide audio sourcé. Offre et métriques à revérifier directement. |
| **Neal.fun / The Password Game / Infinite Craft** — [site créateur](https://neal.fun/), [réception du Password Game](https://knowyourmeme.com/memes/subcultures/the-password-game) | Bibliothèque d'expériences web créatives ; les jeux ne sont pas tous récents et ne sont pas tous primés. | Une règle simple, des conséquences surprenantes et une difficulté qui monte. | Une enquête ou une négociation dont les contraintes apparaissent progressivement, au lieu d'un formulaire de recherche classique. |

**Lecture prudente :** les lignes Radio Garden, WindowSwap et certains jeux sont des inspirations de mécanique. Elles ne prétendent pas démontrer une viralité récente mesurée.

## 4. Banque de projets : transformer le web en objets utiles

| Projet / source | Fonction ou signal | Ce qui vaut la peine d'être emprunté |
| --- | --- | --- |
| **Karakeep, ex-Hoarder** — [repo et explication du créateur](https://github.com/karakeep-app/karakeep) | Environ 31k étoiles affichées ; liens, notes, images, OCR, tags, recherche, archivage et collections collaboratives. | Capturer sans classer, retrouver ensuite. La valeur est le cycle complet et la conservation, pas le résumé seul. |
| **Hoarder : retours Reddit** — [fil utilisateur](https://www.reddit.com/r/selfhosted/comments/1fv4jif/hoarder_the_bookmark_everything_app_35k_stars/) | Des utilisateurs se plaignent de titres/images non extraits sur les liens Reddit, rendant les favoris difficiles à retrouver. | La qualité de l'ingestion et des aperçus est un vrai problème utilisateur ; un bon raisonnement ne répare pas une entrée vide. |
| **changedetection.io** — [repo](https://github.com/dgtlmoon/changedetection.io), [offre officielle](https://changedetection.io/) | Environ 36,2k étoiles affichées ; suivi de modifications, prix, réassort ; hébergement annoncé à 8,99 USD/mois lors de la lecture. | Vendre une surveillance persistante et une alerte utile. « Qu'est-ce qui a changé et que dois-je faire ? » vaut plus qu'un rapport isolé. |
| **Paprika** — [guide officiel](https://dev.paprikaapp.com/help/ios/), [discussion sur disparition de source](https://www.reddit.com/r/PaprikaApp/comments/1vq37hi/disappearing_recipe/) | Extraction de recettes depuis des sites ; une utilisatrice s'inquiète lorsqu'une URL originale disparaît. | Importer une URL et produire un objet manipulable : portions, ingrédients, liste, étapes ; préserver la provenance. |
| **Mealie** — [repo officiel](https://github.com/mealie-recipes/mealie) | Gestionnaire de recettes auto-hébergé ; import URL, planification et API. | Transformer des sources disparates en un plan d'action familial. |
| **Paperless-ngx** — [repo officiel](https://github.com/paperless-ngx/paperless-ngx) | Scanner, indexer et archiver des documents. | Un document entrant devient une ressource retrouvable ; extension possible vers échéance, comparaison et action payante. |
| **OpenRecall** — [repo officiel](https://github.com/openrecall/openrecall) | Environ 3k étoiles affichées ; captures locales indexées et recherche dans l'historique. | Retrouver un contexte oublié, avec données conservées sur l'appareil. |
| **Screenpipe** — [repo et licence](https://github.com/screenpipe/screenpipe) | Environ 22,6k étoiles ; capture locale écran/audio, contexte recherchable et workflows. **Licence source-available commerciale actuellement affichée**, ne pas l'appeler simplement open source. | Repérer une tâche répétée à partir d'une trace puis proposer une automatisation vérifiable. Autorisations et limites de collecte font partie du produit. |
| **TripIt** — [fonction officielle](https://help.tripit.com/en/support/solutions/articles/103000063427/), [plaintes juin 2026](https://www.reddit.com/r/TripIt/comments/1ue6v05/tripit_alternatives/) | Unifier les réservations en itinéraire ; des abonnés rapportent l'échec du transfert d'emails. | L'entrée « transfère cet email » est excellente ; sa fiabilité est centrale. |
| **Recboxd** — [post du créateur](https://www.reddit.com/r/Letterboxd/comments/1vtwbgc/i_shared_my_letterboxd_companion_website_recboxd/) | L'auteur revendique 830 personnes et 20k recommandations générées ; l'index précise recommandation sans IA et comparaison des goûts. Page directe indisponible au lecteur. | Exploiter les goûts existants et la comparaison entre personnes ; chiffres autodéclarés, non preuve de revenus. |
| **Lekkerboxd** — [retours et itération](https://www.reddit.com/r/Letterboxd/comments/1rzphuo/i_posted_my_letterboxd_recommendation_extension/) | L'auteur ajoute l'usage de listes comme sources et l'exclusion de films après feedback. | Donner du contrôle sur les entrées et les exclusions ; ne pas imposer une boîte noire. |
| **The StoryGraph** — [discussion sur recommandations](https://www.reddit.com/r/TheStoryGraph/comments/1wgd0b8/recommendations_are_strange_organizing_books/) | Un utilisateur préfère les lecteurs aux goûts proches aux recommandations automatiques. | La personne qui recommande peut valoir plus que le moteur ; piste d'experts humains augmentés par recherche. |
| **Scira** — [docs officielles](https://cli.scira.ai/docs), [API](https://api.scira.ai/), [bug signalé](https://github.com/zaidmukaddam/scira/issues/252) | Plan de recherche, sources et rapports ; un ticket décrit du markup interne d'outils affiché dans l'UI. | Rendre le parcours de recherche lisible, mais filtrer les détails internes parasites. Ce type de produit existe déjà : simple chat sourcé peu différenciant. |
| **Open Deep Research** — [repo btahir](https://github.com/btahir/open-deep-research) | Rapports à partir de recherches web ; repo marqué archivé le 29 juin 2026 dans l'index. | Étudier le découpage de recherche, sans supposer qu'un repo populaire est encore maintenu. Plusieurs projets portent le même nom. |

## 5. Banque de projets : usages étroits, objets et communautés

| Projet / source | Fonction ou signal | Mécanique transférable |
| --- | --- | --- |
| **Goblin Tools** — [créateur](https://goblin.tools/About) | Petits outils à une tâche pour des tâches difficiles ou accablantes ; fonctionnalités de base gratuites, apps peu coûteuses et Pro. | Une action claire qui soulage immédiatement ; découper un besoin plutôt que demander « de quoi veux-tu parler ? ». |
| **FixBot d'iFixit** — [annonce primaire du 9 décembre 2025](https://www.ifixit.com/News/114700/introducing-fixbot) | Identifier le modèle, poser des questions, rechercher guides et pièces compatibles ; voix adaptée aux mains occupées. L'éditeur décrit aussi les cas non couverts. | **Identifier → diagnostiquer → trouver la bonne référence → agir.** Très bon croisement entre recherche web et valeur monétisable. |
| **DeskThing** — [site et apps](https://deskthing.app/) | Réutilise le Car Thing abandonné en assistant de bureau. Le site affiche téléchargements et communauté, chiffres éditeur non audités. | Donner une seconde vie à quelque chose que le marché a abandonné ; récit émotionnel et résultat physique. |
| **LocalSend** — [repo officiel](https://github.com/localsend/localsend) | Transfert multiplateforme sur réseau local, alternative à AirDrop. | Supprimer une friction interopérabilité précise ; action comprise sans formation. |
| **StreetComplete** — [repo officiel](https://github.com/StreetComplete/StreetComplete) | Contributions OpenStreetMap via questions accessibles. | Convertir un travail de collecte en petites quêtes ; l'humain devient vérificateur de terrain. |
| **Seek / iNaturalist** — [page officielle](https://www.inaturalist.org/pages/seek_app) | Identification d'espèces, informations locales et défis ; différence entre observation privée et contribution publique. | Détecter un objet réel puis enrichir avec contexte et progression. |
| **Merlin Bird ID** — [site Cornell](https://www.merlinbirds.org/) | Identification par son/photo, suggestions offline, liste personnelle. | Reconnaissance immédiate + explication + collection. Le résultat apparaît pendant l'action. |
| **SponsorBlock** — [compte officiel](https://fosstodon.org/@sponsorblock) | Segments sponsors identifiés collectivement. | Des annotations humaines sur le même contenu améliorent l'expérience de tous. |
| **DeArrow** — [description officielle](https://dearrow.ajay.app/), [réaction utilisateur](https://www.reddit.com/r/SponsorBlock/comments/1hs97k6) | Remplace titres et miniatures sensationnalistes par des contributions communautaires. | Montrer le contenu débarrassé de sa mise en scène ; faire ressortir la substance et les preuves. |
| **Too Good To Go** — [fonctionnement officiel](https://www.toogoodtogo.com/en-us/how-does-the-app-work) | Réserver un panier surprise d'invendus, payer, retirer à une plage donnée. | Valeur contrainte par le temps + surprise + transaction simple. Pour nous, vendre un livrable numérique, pas supposer que CREEM gère un marché alimentaire physique. |
| **Ground News** — [méthode officielle](https://ground.news/bias-bar), [critique indépendante](https://www.cjr.org/analysis/the-business-of-balance-ground-news.php) | Compare la couverture et affiche les biais attribués aux sources ; la critique interroge la promesse de neutralité. | Rendre visible ce qui manque dans une perspective ; une jauge de confiance doit expliquer sa méthode. |
| **Beeper** — [site officiel](https://www.beeper.com/) | Regroupe différentes messageries dans une boîte. | Une interface unique pour un flux fragmenté, à condition de résoudre les vrais problèmes de synchro et d'actions. |
| **Superwhisper / OpenWhispr** — [changelog officiel](https://superwhisper.com/changelog), [releases](https://github.com/OpenWhispr/openwhispr/releases) | Dictée intégrée au flux de travail ; correctifs OS et nouvelles actions. | Changer l'entrée du produit : parler tout en travaillant, plutôt qu'ouvrir un tableau de bord. |
| **Plaud** — [discussion utilisateurs](https://www.reddit.com/r/PlaudNoteUsers/comments/1x9mfnf/is_plaud_really_worth_it/), [offre officielle](https://support.plaud.ai/hc/en-us/articles/57724862694937-Plaud-AI-Membership-FAQ) | Certains paient pour une capture fiable et des notes métier ; d'autres critiquent coût, export et support. | Le client paie parfois pour la fiabilité et le temps gagné même si une chaîne gratuite est théoriquement possible. |
| **AI Village** — [hub](https://ai-village-agents.github.io/), [explication du fonctionnement](https://www.lesswrong.com/posts/fanXbcZzpuGPojtHH/how-the-ai-village-works) | Expérience persistante avec agents, objectifs et traces publiques. Le hub indique une collecte vérifiée de 510 USD pour MSF. | Observer une petite société qui travaille vers un résultat réel ; les traces comptent davantage que la personnification. |
| **SillyTavern** — [repo officiel](https://github.com/SillyTavern/SillyTavern) | Environ 36,3k étoiles affichées ; frontend LLM pour utilisateurs avancés. | Personnages et contexte comme interface ; popularité technique ne prouve pas une adéquation à notre main track. |

## 6. Ce que disent vraiment les objections

### 6.1 « C'est juste un wrapper »

Un [fil de septembre 2026](https://www.reddit.com/r/ArtificialInteligence/comments/1ww2khg/reinventing_the_wheel_isnt_a_breakthrough_stop/) critique les duplications d'outils reposant sur les mêmes modèles. Ce n'est pas une preuve que toute interface spécialisée échoue : Goblin Tools et les retours Plaud montrent l'intérêt d'un flux précis.

**Test pour nos idées :** quelle étape difficile est accomplie sans que l'utilisateur doive lui-même coller des prompts, vérifier dix liens, exporter et recomposer le résultat ?

### 6.2 « Encore un abonnement »

Un [fil du 26 février 2026](https://www.reddit.com/r/ArtificialNtelligence/comments/1rfh1la/is_anyone_else_feeling_subscription_fatigue_with/) évoque le cumul de trois abonnements IA ; son index affiche +19 votes, signal modeste. FOG met explicitement en avant l'achat unique. Hypothèse à tester : crédits pour une mission ponctuelle, paiement par dossier ou pack ; ne pas en déduire une préférence universelle contre l'abonnement.

### 6.3 « Le graphique accuse trop vite »

Dans [la discussion sur les fausses promotions](https://www.reddit.com/r/Frugal/comments/1y5b98c/nondiscount_discounts_are_predatory/), certains dénoncent une hausse artificielle du prix de référence ; d'autres rappellent le changement du marché des SSD. **La discussion contredit une conclusion automatique.** Un produit temporel doit distinguer prix barré, prix payé, vendeur, SKU, période et contexte. Une courbe historique n'établit pas à elle seule une fraude. L'index et la page donnent des indications de date différentes : ne pas utiliser sa date comme repère fiable.

### 6.4 « Les agents ont inventé leur langue »

Le repo GibberLink dit explicitement que les agents sont **promptés** pour changer de protocole ; ggwave est une bibliothèque existante. Il ne prouve pas une langue secrète émergente. En démo, expliquer ce qui est conçu et ce qui est généré évite un effet spectaculaire fragile.

### 6.5 « Le hardware remplace mal mon téléphone »

Les [retours Rabbit r1](https://www.reddit.com/r/Rabbitr1/comments/1g8ngjj) opposent curiosité et usage fiable. L'intérêt de DeskThing est différent : un objet connu récupère une fonction. Pour nous, éviter un nouveau support si une démo web suffit ; introduire un objet seulement s'il explique la valeur.

## 7. Croisements de mécaniques à proposer à l'équipe

Les concepts suivants sont **des hypothèses issues de la recherche**, pas des produits validés. Les prix seraient à tester ; les capacités exactes des sponsors sont à confirmer dans leurs docs et au brief. Aucune implémentation préparée avant l'événement.

| Croisement | Expérience proposée | Keenable central | CREEM central | Risque principal |
| --- | --- | --- | --- | --- |
| **Fog of war × enquête web** | Une carte de connaissances se révèle au fil d'une mission : chaque zone débloquée contient preuves, objets et prochaine question. | Recherche et sources qui alimentent réellement les étapes. | Achat de missions numériques ou crédits de recherche ; accès après webhook. | Jeu joli mais valeur métier floue. |
| **FixBot × DeskThing × marché de savoir-faire** | Photo d'un appareil abandonné → modèle exact → options de seconde vie → dossier compatible et guide. | Manuels, références, compatibilité, projets existants et sources. | Vente du dossier numérique de restauration ; pas vente supposée de pièces physiques. | Trop large ; choisir un seul type d'appareil et des opérations non dangereuses. |
| **Paprika × plans de fabrication** | Une URL de tutoriel devient une fiche structurée avec prérequis, budget, pièces, alternatives et étapes. | Extraire plusieurs sources et compléter les références manquantes. | Achat/export de packs numériques et suivi de crédits. | Ressembler à un simple résumé ; prouver la compatibilité des composants. |
| **Make Real × offre qui s'achète** | Dessiner une offre ou un service sur canvas ; obtenir un prototype avec produits numériques documentés et checkout actif. | Recherche des références et contraintes qui justifient l'offre. | Créer/payer une vraie offre test ; déblocage concret. | Trop proche du générateur de boutique générique ; choisir un métier précis. |
| **Internet Roadtrip × recherche collective** | Une salle choisit la prochaine piste ; les agents dépensent un budget limité pour résoudre un mystère de marché. | Les choix modifient les recherches et résultats sourcés. | Une équipe achète une session ou un pack de recherches ; compteur réel. | Spectacle collectif sans payeur identifiable. |
| **DeArrow × historique marketing** | Une page passe de promesse séduisante à récit factuel : ce qui a changé, preuves et incertitudes. | Versions historiques et comparaisons sourcées, si disponibles. | Rapport payant ou veille par abonnement. | Déjà proche de l'ancienne piste ; éviter de promettre une vérité universelle. |
| **Karakeep × billet de savoir vivant** | Un dossier acheté conserve ses sources et signale quand une conclusion importante devient périmée. | Recherche initiale et nouvelles preuves. | Achat du dossier et renouvellement explicite de la surveillance. | Coût et maintenance de veille ; limiter à quelques sources et changements importants. |
| **Merlin × expertise instantanée** | Reconnaître un objet, puis afficher trois hypothèses et demander la seule question qui départage. | Chercher les références qui permettent le diagnostic. | Crédit par diagnostic/document numérique terminé. | La vision seule impressionne mais n'explique pas le paiement. |

**Pistes les plus différentes de l'ancien dossier :** restauration d'objets abandonnés, exploration avec brouillard de guerre, tutoriels transformés en plans exécutables et canvas d'offres concrètes. Elles combinent des usages et des mécaniques observés ; elles demandent encore une sélection et une confrontation aux API réelles.

## 8. Audit de l'ancienne version

| Ancienne affirmation / pratique | Traitement dans cette version |
| --- | --- |
| « Agents qui interagissent = format viral n°1 » | Retiré : aucun échantillon représentatif ne permet ce classement. Conservé comme mécanique parmi d'autres. |
| Chiffres de vues/likes/reposts de la boucle d'au revoir | Non repris comme faits établis : recherche ciblée sans preuve primaire suffisante dans cette session. |
| « La moitié de ce que disent les moteurs IA… » dans le script | Retiré : un résultat de benchmark ne s'applique pas automatiquement à tous moteurs et usages. |
| Chiffres de marché et levées utilisés pour justifier une idée | Renvoi aux documents techniques/contextuels après vérification ; ils ne prouvent pas la demande pour notre projet. |
| Tarif CREEM contradictoire et fonctionnalités affirmées | Aucun nouveau tarif sponsor utilisé ici ; vérifier dans les docs live et au workshop. |
| Réseau d'agents présenté comme preuve d'autonomie | Distinguer scaffolding humain, instructions, traces et résultat ; voir GibberLink et AI Village. |
| HN présenté via digests comme classement de succès | Non utilisé comme preuve primaire de popularité sans fil exact et compteur. |
| « Source-available » traité comme « open source » | Distinction explicite pour Screenpipe ; vérifier les licences avant réutilisation. |

## 9. Pistes à creuser ensuite

1. Retrouver les posts X d'origine, lire leurs réponses et vérifier les compteurs sans se fier aux résumés de tendances.
2. Examiner en vidéo les projets head-tracking, pigeons et promenades pour décomposer précisément le moment de surprise.
3. Rechercher des projets de réparation numérique, guides interactifs et réutilisation d'objets **primés** : ce fichier n'attribue pas un prix à une simple démo populaire.
4. Explorer des besoins payants hors builders : associations, artisans, collectionneurs, guides locaux, formateurs et mainteneurs d'équipements.
5. Pour chaque concept final, vérifier trois choses : quelqu'un cherche déjà à résoudre le problème ; la recherche web modifie vraiment l'action ; l'achat débloque un livrable concret.
