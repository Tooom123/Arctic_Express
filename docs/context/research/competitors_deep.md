# Concurrents et prototypes : ce qui fonctionne vraiment dans la mécanique

> Deuxième vague, 2 décembre 2026. **48 requêtes ciblées réellement exécutées** ; [journal](competitors_queries.md). Lecture de pages de projets, palmarès, README et quatre fichiers Python de Verdict. Aucun code exécuté, aucun paiement réalisé, aucune vidéo prétendument visionnée.
>
> **O** : organisateur/sponsor pour le prix. **A** : description de l’équipe. **C** : code public lu. **I** : texte indexé, ouverture directe indisponible. Les comparaisons et adaptations sont notre analyse.

## 1. Les découvertes qui changent la sélection

- **Lore couvre déjà précisément « des agents vendent leurs recherches à d’autres agents ».** Le refaire avec une recharge de crédits constitue une variante, pas une originalité établie.
- **SmartCart a une catégorie désormais vérifiée** : première place **VC Big Bet Challenge** chez Hack-Nation. Ce n’est pas une preuve de victoire générale tous tracks.
- **Procure-OS expose un vrai repo et une fiche de soumission détaillée.** Son ERP de démonstration est simulé par Google Sheets ; son parcours documenté demande à l’opérateur de jouer le fournisseur.
- **Verdict a un code plus nuancé que la promesse « vérifie ses citations ».** Il vérifie une correspondance d’URL/domaine et quelques exceptions, sans établir que le texte cité prouve chaque affirmation.
- **Tekton distingue honnêtement sa construction agentique de son application publiée**, qui affiche des artefacts figés. Le produit visuel est une inspiration différente d’un agent de recherche interactif.
- Les liens courts de **ReelTake**, les repos de **QualiFind**, **Lore** et **Votive** n’ont pas été résolus avec assez de certitude. Leur fonctionnalité reste une description d’équipe quand aucun code n’est accessible.

## 2. Lore : capitaliser les découvertes, y compris les impasses

**Prix O/I** : troisième **World ID Agent Pass**, ETHGlobal Mumbai. [Fiche ETHGlobal](https://ethglobal.com/showcase/lore-erhy9).

**Description A/I** : un résultat de recherche est soumis, évalué pour son originalité puis voté par les contributeurs du sujet. L’achat porte sur un sujet et inclut ses futures contributions ; les auteurs reçoivent une part des ventes. Un graphe relie les découvertes antérieures. L’identité humaine derrière l’agent sert à attribuer contributions et votes. L’équipe décrit un stockage chiffré, des passes d’accès et un marquage des copies pour retrouver une fuite.

**Vérification disponible** : la fiche détaille des contrats, une passerelle MCP et un test de bout en bout déclaré. Les boutons « code » et « démo » apparaissent dans le texte indexé, mais leurs destinations n’ont pas été récupérées. Aucun audit de ces contrats ni test du marquage ici.

**Différenciation possible — hypothèse** : vendre une expérience reproductible avec entrées, coût, échec et résultat, plutôt qu’un texte de recherche générique. Il resterait à démontrer pourquoi ce résultat est plus utile qu’une recherche neuve. La valeur distinctive de Lore est la mémoire économique collective ; ses garanties ne peuvent pas être transférées automatiquement à une version CREEM.

## 3. Votive : payer une capacité quand elle devient possible

**Prix O/I** : deuxième **1inch — Build an Aqua App**, ETHGlobal Lisbon 2026. [Fiche ETHGlobal](https://ethglobal.com/showcase/votive-p78qo).

**Description A/I** : l’utilisateur donne une mission et des ressources. La mission est convertie en schéma signé ; si l’agent échoue au test de capacité, elle attend et est réévaluée lors de nouvelles sorties de modèles. Le mécanisme annoncé associe ressources séparées, tests publics, attestations et versements par jalons. Les frais annoncés sont 2 % annuels sur les ressources en attente et 8 % des gains au-delà du principal.

**Limite** : le texte décrit une architecture Solidity, un journal signé et un marché de ressources ; code et exécution non vérifiés ici. Il ne prouve pas qu’un souhait arbitraire soit réalisé ou qu’un test soit impossible à tromper.

**Transfert — hypothèse** : remplacer un abonnement au chatbot par une demande à critères explicites, par exemple « trouve trois pièces compatibles en stock ». La mécanique intéressante est le **test de réussite**, pas la garde de fonds. Une vente par un marchand unique de son propre service est à distinguer d’un séquestre ou d’une place de marché.

## 4. Verdict : l’enquête devient une décision de contrôle

**Prix O** : Champion, Web Data UNLOCKED, clôture le 31 mai 2026. [Palmarès lablab](https://lablab.build/ai-hackathons/brightdata-ai-agents-web-data-hackathon/live). [Fiche de soumission](https://lablab.build/ai-hackathons/brightdata-ai-agents-web-data-hackathon/verdict/verdict-ai-counterparty-due-diligence-agent).

La soumission annonce recherche web, contrôle OFAC, verdict APPROVE/ESCALATE/BLOCK, comparaison avec le contrôle précédent et rapport PDF. Le [README](https://github.com/Anna-ray/verdict) distingue explicitement mode mock hors ligne et mode live. Le [Space publié](https://huggingface.co/spaces/AnnaRay9999/verdict) répondait « sleeping » lors de la consultation ; le parcours n’a pas été relancé.

### Lecture de code C

| Fichier lu | Observation précise | Implication |
| --- | --- | --- |
| [agent.py](https://github.com/Anna-ray/verdict/blob/main/agent.py) | Trois recherches construites à partir du nom : site officiel, risque/réputation, avis fournisseurs. Les pages sont nettoyées ; si aucune page n’est lisible, les résumés de recherche servent de repli. | Bonne visibilité des étapes ; vérifier quand le verdict repose seulement sur des extraits. |
| [sanitizer.py](https://github.com/Anna-ray/verdict/blob/main/sanitizer.py) | Remplacement de quelques motifs d’injection connus par expressions régulières, nettoyage et troncature. | Ce mécanisme n’établit pas une résistance générale à l’injection. |
| [verdict_engine.py](https://github.com/Anna-ray/verdict/blob/main/verdict_engine.py) | Le modèle génère un score ; le code impose les bandes 0–25, 26–69 et 70–100 pour le verdict. | La cohérence score/étiquette est déterministe ; l’exactitude du score reste un autre problème. |
| [verifier.py](https://github.com/Anna-ray/verdict/blob/main/verifier.py) | Accepte URL collectée, même domaine, ou certaines sous-chaînes « autoritatives » ; ajoute des indicateurs de vérification. | Une URL du bon domaine peut ne pas être la page lue. Aucune vérification d’implication textuelle n’apparaît dans cette fonction. |

**Différenciation possible — notre analyse** : exiger un passage exact, rattacher chaque décision à une preuve précise et mesurer les erreurs. Une couleur verte issue d’un lien ne suffit pas. Ne pas reprendre le vocabulaire « audit-grade » comme une certification de notre part.

## 5. Tekton : faire de la provenance une partie du rendu

**Prix O/A** : premier Claude Build Day, confirmé dans le dossier principal par l’annonce Anthropic. [Repo](https://github.com/tangxiya-star/Tekton), [démo](https://tekton-build.vercel.app).

Le README décrit une géométrie paramétrique issue d’un corpus architectural cité, un rendu navigable et quatre catégories de provenance. Le vérificateur recalcule des dimensions à partir des composants. Le scénario de corruption volontaire modifie le toit puis montre le refus du vérificateur.

**Limite explicite du README** : le site publié n’effectue aucun appel LLM ; il affiche des artefacts figés. Les dossiers [scripts](https://github.com/tangxiya-star/Tekton/tree/main/scripts) contiennent notamment recherche, orchestration, dérivation et vérification ; cela ne prouve pas un pipeline live sur n’importe quel bâtiment. Le code de ces scripts n’a pas été audité intégralement.

**Transfert — notre analyse** : transformer la recherche en **objet manipulable**, dont chaque pièce est reliée à sa preuve : assemblage de réparation, carte, arbre de droits ou chronologie. La provenance peut modifier l’apparence de l’objet et devenir le moment de démo. Le rendu doit dire ce qui est connu, déduit ou supposé.

## 6. ReelTake : des documents de niche deviennent de l’argent récupérable

**Prix O** : Productivity Powerhouse à Londres, confirmé par [Xero](https://devblog.xero.com/the-summer-of-xero-developer-london-denver-and-the-rise-of-the-builder-42e0b0893a8d). L’équipe rapporte aussi Best use of Make et 3 000 £ pour le premier prix. [Post Arad](https://www.linkedin.com/posts/arad-soutehkeshan_big-weekend-my-teammate-and-i-took-home-activity-7480885179151003648-IktT), [Katie Hill](https://uk.linkedin.com/in/katie-hill-fullstack).

L’équipe décrit email → relevé de billetterie → application de la répartition contractuelle par salle/exploitant → facture Xero. Lovable et Make accélèrent l’intégration ; la valeur vient surtout d’un format métier et d’une règle de calcul précise.

Les liens [démo](https://lnkd.in/edn74yG8) et [code](https://lnkd.in/eq3PEFxZ) échouent à l’ouverture. Le profil GitHub de Katie est identifié, mais aucun dépôt ReelTake n’y est établi par la lecture accessible. Ne pas conclure que le calcul, les intégrations ou les droits ont été audités.

**Transfert — hypothèse** : rechercher des opportunités ou conditions d’exploitation pour un créateur, puis vendre un dossier exploitable. Le paiement du service ne doit pas être confondu avec l’encaissement des recettes d’un tiers.

## 7. QualiFind : l’éligibilité ne suffit pas à prendre une décision

**Prix A/I** : première place Claude Community Chicago, revendiquée par [Delores Hanson](https://www.linkedin.com/posts/delores-hanson_recently-i-had-the-chance-to-build-with-an-activity-7496193082418278400-WDIl). L’équipe dit avoir assemblé en environ quatre heures logements accessibles financièrement, courses, écoles, bibliothèques, parcs et transports en temps réel.

La distinction utile est entre **être éligible** et **pouvoir y vivre** : trajet, accès quotidien, proximité de proches. Il s’agit d’une jointure de contraintes personnelles et de données publiques, pas seulement d’une recherche de logement.

Repo, démo et annonce indépendante du palmarès non trouvés. Les noms « QualiFind » renvoient aussi à un vieux portail de placement étudiant et à d’autres services : ne pas les fusionner.

**Transfert — hypothèse** : un outil qui explique pourquoi une option convient à une personne, avec ses sources et ses inconnues. L’association, l’employeur ou l’accompagnateur pourrait être le client ; aucune volonté de payer n’a été démontrée.

## 8. SmartCart et Procure-OS : deux moitiés complémentaires du procurement

### SmartCart

**Prix O/I désormais établi** : premier **VC Big Bet Challenge**, [annonce Hack-Nation](https://www.linkedin.com/posts/hack-nation_hacknation-vcbigbet-startups-activity-7435812080491839488-gDiE). App4It : Savo Simeunovic, Sophia Soares, Julia Agüero, Marin Susic.

Le [post d’équipe](https://www.linkedin.com/posts/ssimeunovic_this-weekend-was-a-surreal-experience-team-activity-7426538572804931584-DocH) décrit brief d’événement → fournitures suggérées → contacts commerçants pour remises/sponsoring ; interface vocale ajoutée. Pas de repo ni de preuve d’accord commercial identifiés.

**Mécanique** : partir d’un objectif humain, puis découvrir le panier et les partenaires nécessaires. L’autonomie déclarée ne prouve pas que des commerçants ont réellement accordé des remises.

### Procure-OS

**Prix A** : premier de l’édition Mumbai + prix n8n et Blackbox selon [Rahil](https://www.linkedin.com/posts/rahilk9_11wwh-elevenlabs-n8n-activity-7405520090831597569-m3mc). [Fiche de soumission AI Tinkerers](https://aitinkerers.org/hackathons/h_aLMhJm_onJI/entries/ht_vyRXsrz5GG8), [repo](https://github.com/RahilKothari9/procure-os), [site](https://procure-os-neon.vercel.app).

Le README expose sélection d’une commande, injection du contexte dans l’agent vocal, négociation en anglais/hindi, lecture de confirmation et escalade via n8n. Google Sheets sert de stockage ; la soumission le qualifie d’ERP simulé. Le guide de démo demande de jouer le rôle du fournisseur. Les workflows externes et clés restent nécessaires ; avoir le frontend ne suffit pas.

**Croisement — notre analyse** : SmartCart formule la demande ; Procure-OS clôt la conversation. Pour huit heures, une recherche sourcée, trois offres comparées et un service numérique facturé constituent un périmètre plus vérifiable qu’un achat autonome généraliste.

## 9. Ce que nous ne pouvons pas appeler nouveau

| Proposition | Antécédent trouvé | Différenciation à prouver |
| --- | --- | --- |
| « Les agents vendent leur recherche » | Lore | Type de résultat, réutilisation, évaluation et client précis |
| « Une mission est payée si l’agent réussit » | Votive | Test de réussite indépendant et mécanisme de vente réalisable |
| « Recherche web avant paiement B2B » | Verdict | Qualité de preuve, vraie gestion des contradictions, décision utile |
| « Un agent négocie avec un fournisseur » | Procure-OS, SmartCart | Résultat mesuré, contraintes réelles, consentement et clôture |
| « Recherche → objet visuel avec sources » | Tekton | Nouvelle interaction et pipeline réellement exécuté |
| « Données publiques + besoins personnels » | QualiFind | Choix assez important et livrable assez utile pour être acheté |
| « OCR → règle métier → paiement » | ReelTake | Document sous-exploité, règle fiable et réduction concrète du travail |

Ces comparaisons ne démontrent ni brevetabilité ni absence mondiale de concurrents. Elles empêchent surtout de confondre une mécanique déjà publique avec une innovation radicale.

## 10. Trois unités de valeur plus intéressantes qu’un accès générique

**Hypothèses issues des cas étudiés**, à arbitrer dans la synthèse :

1. **Un dossier prêt à agir** : plan de réparation, demande de droits, itinéraire compatible, panier d’organisation. Le web apporte les preuves ; CREEM vend notre propre livrable.
2. **Une exploration qui produit un objet** : carte, reconstruction, arbre de compatibilité ou scénario. L’utilisateur peut interroger ses éléments et voir ce qui manque.
3. **Une mission avec critère de réussite** : résultat borné, coût annoncé, réponse « pas trouvé » explicite. Le test vérifie ce qui a été livré ; le paiement suit les capacités réellement disponibles.

Le portage des modèles crypto ne peut pas supposer que CREEM fournit garde de fonds, séquestre ou place de marché. Le dossier sponsors doit être consulté avant de retenir un tel mécanisme.

