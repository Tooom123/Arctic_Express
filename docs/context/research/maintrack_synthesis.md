# Synthèse — quels croisements méritent notre Ground Hack ?

> **2 décembre 2026.** Synthèse des neuf subagents et de la recherche du coordinateur : [corpus, méthode et journaux](README.md). Les concepts sont des hypothèses à sélectionner, pas des produits construits ni une preuve de demande. La [revue indépendante](evidence_review.md) porte sur les affirmations importantes, pas sur chaque ligne du corpus.

## 1. Trois directions à comparer

Je retiendrais trois approches, qui peuvent partager un même exemple concret :

| Direction | Promesse compréhensible | Pourquoi elle mérite une place | Inconnue décisive |
| --- | --- | --- | --- |
| **Second Life Dossier — seconde vie d’un objet abandonné** | « Cet appareil n’est plus supporté. Voilà ce qu’il peut encore devenir, avec les preuves de compatibilité. » | Un objet familier, une transformation visible, un dossier numérique qu’on peut acheter | Trouver un modèle précis avec des sources qui permettent réellement de choisir |
| **Evidence Escape — enquête collective jouable** | « Résolvez une énigme réelle ; vos choix changent les recherches et les preuves révélées. » | Rencontre entre jeu collectif, exploration et recherche ; démo immédiatement participative | Avoir une enquête qui reste intéressante quand les faits contredisent notre scénario |
| **Proof Budget — choisir la prochaine preuve** | « Avec ce budget, quelle recherche peut réellement changer la décision ? » | Intégration naturelle recherche/consommation ; raisonnement et coût observables | Mesurer un effet réel sans inventer des probabilités ou une information gain décorative |

**Mon inclination actuelle :** partir d’un objet ou d’un document concret, puis emprunter l’interface de l’enquête et la discipline du budget. Cela donne une histoire humaine, un résultat manipulable et un problème technique borné. Il faudra garder une seule promesse dans le pitch.

L’autre direction ambitieuse, issue de la dernière vague, est **l’archive devenue monde navigable** : une lettre, une photo ou un objet ouvre une carte de lieux, de dates et de relations sourcées. Elle a une forte matière visuelle, mais son client et son exemple de départ doivent être choisis avec soin.

## 2. Ce que les gagnants nous apprennent réellement

### Un format métier précis peut porter la valeur

[Wrench Board et les gagnants Opus 4.7](https://claude.com/resources/articles/meet-the-winners-of-built-with-opus-4-7-claude-code-hackathon) montrent notamment réparation, entraînement et outils créatifs. [ReelTake, confirmé par Xero](https://devblog.xero.com/the-summer-of-xero-developer-london-denver-and-the-rise-of-the-builder-42e0b0893a8d), transforme un document de billetterie en facture selon une règle métier. Leur intérêt pour nous : une entrée banale peut déboucher sur un résultat dont l’usage est évident.

Cela ne prouve pas qu’un dossier de réparation sera acheté. Le [complément sur les besoins](user_needs_counterexamples.md) contient aussi les objections, les alternatives gratuites et les produits existants.

### La provenance peut devenir une partie du produit visible

[Tekton](https://github.com/tangxiya-star/Tekton) relie les éléments d’une reconstruction à des preuves et catégories de provenance. Le site publié affiche des artefacts figés ; nous n’en déduisons pas un générateur live universel.

**Ce qu’on peut reprendre conceptuellement :** cliquer une pièce, un lieu ou une relation ouvre la source qui la justifie ; un élément incertain reste visuellement distinct. Une citation peut faire partie de l’objet et de l’interaction.

### Un désaccord donne un moteur à la démo

[Crux](https://github.com/mian-abd/Crux) propose plusieurs explications et choisit une expérience discriminante selon son coût. Ses limites sont explicites : composants encore prédéfinis, une tâche principale évaluée, et sélection EIG qui ne bat pas le hasard dans son expérience BoxingGym.

**Ce qu’on peut retenir :** montrer quelle question reste ouverte, quelle preuve la départage et ce que la recherche a changé. Aucun gain général d’efficacité n’est établi pour notre futur système.

### Un moment de transformation aide à comprendre

[GibberLink](https://github.com/PennyroyalTea/gibberlink) rend son changement de mode audible. [tldraw Make Real](https://tldraw.dev/blog/make-real-the-story-so-far) transforme un dessin en objet fonctionnel et permet de l’annoter. [Incredibox](https://www.incredibox.com/info/faq) rend la composition de rôles directement manipulable.

**Application possible :** l’utilisateur dépose un rôle « contradicteur » sur une recherche, et une incompatibilité apparaît avec sa preuve ; ou il fait glisser une date et l’objet change avec les sources disponibles. L’effet doit correspondre à un travail réel du système.

## 3. Option A — Second Life Dossier

**Croisement : DeskThing × Wrench Board × Tekton × Crux.**

### Le produit

L’utilisateur fournit le modèle d’un appareil abandonné ou une annonce qu’il envisage. Le système construit quelques secondes vies documentées : usage d’origine encore possible, réemploi différent, ou option non réalisable. Il expose interfaces, références, incompatibilités et inconnues.

Le produit vendu est **notre dossier numérique original** : carte des options, éléments sourcés, prérequis, budget estimatif et export. La vente de composants et l’intervention matérielle ne font pas partie de cette offre.

### Le rôle des sponsors

- **Keenable** retrouve documentation, projets existants et références. Une incompatibilité découverte doit éliminer une option ou changer le plan.
- **CREEM** vend le dossier ou un pack d’approfondissements, tient les crédits et contrôle la livraison/export. Le solde est réellement lu et débité dans le parcours de test retenu.

### Démo cible en 90 secondes

| Temps | Événement |
| --- | --- |
| 0–10 s | Photo ou référence exacte : « plus de support officiel » |
| 10–30 s | Trois usages apparaissent sur un objet/canvas ; leurs sources s’ouvrent |
| 30–50 s | Une recherche départage deux options ; une mauvaise compatibilité est rejetée |
| 50–70 s | Achat de test ou recharge CREEM ; changement effectif des droits ou du budget |
| 70–90 s | Dossier final livré, sources cliquables, consommation affichée |

### Pourquoi quelqu’un paierait — hypothèse

Un passionné, un collectionneur ou un petit reconditionneur évite une longue recherche ou une mauvaise acquisition. Une hypothèse de **5–15 € par dossier** figure dans la contre-épreuve ; aucun achat ne valide ce prix.

### Ce qui peut tuer l’idée

[FixBot Pro](https://www.ifixit.com/Info/FixBot_Pro) vise déjà les réparateurs et reconditionneurs. Il faut démontrer une **transformation d’usage**, une compatibilité ou une décision avant achat réellement spécifique. Photo → chat → manuel serait trop proche de l’existant.

**Petit périmètre crédible :** une famille d’appareils et quelques transformations documentables, sans réparation dangereuse en direct. L’exemple réel doit être trouvé au début du hack avant d’investir dans le rendu.

## 4. Option B — Evidence Escape

**Croisement : Shill or Chill × Internet Roadtrip × Wikitrivia × Transcribathon × Co-STORM.**

### Le produit

Une salle achète une enquête documentaire : origine d’un objet culturel, évolution d’un lieu, chaîne d’influences ou histoire derrière une archive. Les participants choisissent une hypothèse ; des agents cherchent les preuves et révèlent de nouvelles zones, dates ou relations.

Les éléments de mise en scène peuvent être fictifs, mais ils sont séparés des affirmations factuelles. La mission doit pouvoir se terminer par « preuve insuffisante » sans casser l’expérience.

### Le rôle des sponsors

- **Keenable** recherche les indices selon la piste réellement choisie. Les preuves obtenues modifient le graphe ou le dénouement.
- **CREEM** vend le pass de salle ou le pack de missions numériques, et donne les droits correspondants. Aucun gain monétaire ou pari.

### Démo cible

Achat d’un pass → objet mystérieux → deux hypothèses proposées au public → vote → recherche courte → preuve et date visibles → graphe qui se réorganise → conclusion documentée.

Une vidéo de deux minutes peut montrer le même parcours et ouvrir la source qui a changé l’enquête.

### Payeur possible — hypothèse

Petit événement d’équipe, atelier culturel ou enseignant ; la contre-épreuve propose **10–30 € par groupe** comme hypothèse. La qualité de l’expérience et la répétabilité restent à établir.

### Ce qui peut tuer l’idée

[Questo](https://questoapp.com/) vend déjà des quêtes, et les guides locaux à crédits existent. Le simple quiz généré est peu distinctif. Notre différence serait **une enquête où une recherche variable change l’histoire**, avec une ressource documentaire qui reste après la partie.

**Petit périmètre :** une mission terminable en trois choix, un type de sujet et une salle. Faire un moteur de jeux généraliste dépasserait la journée.

## 5. Option C — Proof Budget

**Croisement : Crux × Lore × Are.na × jeu de ressources limitées.**

### Le produit

Une demande précise ouvre deux ou trois hypothèses. Les agents internes proposent les vérifications possibles, leur coût estimé et ce qu’elles pourraient départager. Le service exécute la suivante dans un budget borné et conserve le résultat, y compris les impasses.

La sortie est un dossier ou un objet documentaire : décision, alternatives, preuves utilisées, éléments non résolus et consommation. Les agents appartiennent au même service ; leurs budgets de calcul ne sont pas une monnaie transférable.

### Le rôle des sponsors

- **Keenable** apporte les preuves externes manquantes.
- **CREEM** vend des crédits de missions et enregistre la consommation. Un identifiant relie mission, événement d’usage et débit, selon la fonction choisie.

### Démo cible

Question binaire concrète → hypothèses et trois recherches possibles → prix/budget annoncé → achat du pack → exécution d’une vérification → passage exact qui élimine une option → dossier et consommation.

### Payeur possible — hypothèse

Une petite équipe qui prépare une décision répétitive et veut borner son coût de recherche. Le sujet doit être assez précis pour éviter une offre « deep research pour tout ».

### Ce qui peut tuer l’idée

[Lore](https://ethglobal.com/showcase/lore-erhy9) couvre déjà la vente et la mémoire économique de recherches entre agents. Crux couvre la sélection d’expériences. Elicit et d’autres agents produisent déjà des rapports et tableaux.

Notre différence à prouver serait la **décision bornée, l’épreuve observable et le coût expliqué**. Il faut éviter un pseudo-score scientifique d’incertitude. « Une incompatibilité confirmée » est plus vérifiable que « confiance passée de 62 à 97 % ».

**Petit périmètre :** trois types de vérification, un livrable et une règle d’arrêt. Une compétition interne visuelle peut rendre la démo forte ; construire une place de marché n’apporte rien au MVP.

## 6. Comparaison selon les cinq critères

Reprise de la [contre-épreuve indépendante](maintrack_skeptic.md). **Appréciations subjectives de potentiel pour un MVP livré**, pas notes d’exécution déjà acquises ni prédictions du jury. Les écarts de quelques points n’ont pas de précision statistique.

| Concept | Technique /20 | CREEM + Keenable /20 | Business /20 | Créativité /20 | Démo /20 | Total |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Second Life Dossier | 16 | 18 | 16 | 17 | 18 | 85 |
| Evidence Escape | 16 | 18 | 13 | 19 | 19 | 85 |
| Proof Budget | 15 | 19 | 15 | 17 | 18 | 84 |
| Pattern Rescue | 12 | 18 | 16 | 19 | 18 | 83 |
| Living Atlas | 16 | 18 | 14 | 16 | 18 | 82 |
| Signal Genealogy | 17 | 19 | 18 | 12 | 15 | 81 |
| Release Kit | 15 | 18 | 17 | 15 | 15 | 80 |
| Reverse Brief | 15 | 17 | 15 | 17 | 16 | 80 |
| Adversarial Rehearsal | 16 | 17 | 16 | 12 | 17 | 78 |
| Reality Village | 13 | 17 | 11 | 18 | 19 | 78 |

Les trois premières options correspondent à trois compromis : résultat concret plus facile à expliquer à un acheteur ; expérience plus mémorable ; problème technique de consommation plus visible.

## 7. Banque élargie : dix autres croisements

| Assemblage concret | Ce qu’on pourrait vendre | Ce qui le rend distinctif à examiner | Point faible |
| --- | --- | --- | --- |
| **Are.na × Old Weather × Historypin** | Une archive autorisée transformée en constellation navigable | Un nom dans une lettre rejoint un lieu, un trajet et des preuves publiques | Couverture, homonymes, droits ; l’archive doit être fournie avec consentement |
| **Incredibox × Co-STORM** | Session d’exploration où l’utilisateur compose son équipe de recherche | Ajouter un rôle change l’objet obtenu, de façon perceptible | Des rôles sans effet mesurable seraient du décor |
| **Dollar Street × seconde vie** | Comparaison visuelle de trois devenirs d’un même objet | Une unité concrète rend coûts et compromis comparables | Sources de coûts incomplètes ; pas de prétention à une analyse environnementale certifiée |
| **Low-tech Lab × inventaire × Make Real** | Plan original adapté aux matériaux déjà possédés | Recherche des dépendances et génération d’une variante compatible | Fiabilité technique ; choisir un projet simple et non dangereux |
| **Cart-to-Kitchen × patron de couture** | Patron numérique d’un accessoire adapté à un tissu disponible | Partir des ressources existantes et résoudre la géométrie | Tailornova existe ; besoin de compétence métier |
| **Musicmap × Radiooooo × patrimoine local** | Capsule culturelle originale et sourcée | Explorer influences, lieu et époque comme un parcours | Recherche des droits ; pas de revente de musique sans autorisation |
| **Karakeep × dossier vivant × Monitors** | Atlas documentaire acheté avec suivi optionnel | Une conclusion est signalée comme vieillissante et corrigée | Monitor non immédiat ; visualisation seule peu monétisable |
| **Breadcrumbs × généalogie d’événements** | Dossier d’indices avant un événement précis | Chaîne causale ou temporelle explicable et testable | Les projets Prompt sont proches ; ne pas promettre la prédiction |
| **ReelTake × SourceScanner × création indépendante** | Kit documentaire d’exploitation d’une œuvre | Conditions publiques deviennent formats, échéances et pièces à préparer | Droits spécifiques et concurrence de distribution ; pas d’encaissement de revenus tiers |
| **Mistralverse × Evolution of Trust × fait réel** | Scénario jouable avec règles et agents visibles | Modifier une contrainte extérieure révèle une dynamique | Payeur moins évident ; simulation ne prédit pas la société |

Voir [les 33 inspirations atypiques](outlier_mechanics.md) pour les sources et états actuels des projets. Plusieurs sont anciens ou archivés : on emprunte une mécanique, pas une preuve de buzz récent.

## 8. Les capacités sponsor qui changent la sélection

Le [dossier primaire complet](sponsor_feasibility.md) distingue documenté et testé. Les points structurants :

- La **sandbox CREEM sans clé préalable** est documentée. Les crédits et meters sont natifs ; un simple pack à usage demande un débit explicite dans le parcours documenté retenu.
- Les **splits** servent aux collaborations ; ne pas en déduire le règlement de vendeurs indépendants. Notre offre peut rester celle d’un marchand unique vendant son propre résultat numérique.
- La **marketplace CREEM** a des conditions d’accès. La démo doit fonctionner avec le parcours effectivement accessible au hackathon.
- **SELECT** extrait et structure ; il ne certifie pas la vérité. Latence de plusieurs secondes à plusieurs minutes possible.
- **Time Machine** demande accès et captures utiles. **Monitors** n’apporte pas immédiatement des résultats historiques à sa création.

Ces limites n’empêchent pas une forte intégration. Un changement réel de droits, une livraison et une consommation correctement affichés montrent mieux le rôle CREEM qu’un bouton de paiement isolé.

## 9. Choisir au début de l’événement avec un exemple

Pour les trois options finales, chercher d’abord :

1. une entrée réelle que le public comprend en une phrase ;
2. deux sources publiques qui changent effectivement la sortie ;
3. un livrable numérique dont on peut montrer l’usage ;
4. une fonction CREEM accessible qui modifie réellement droits ou capacité ;
5. un parcours complet de 90 secondes, avec un cas « pas trouvé » explicable.

**Exemple pour Second Life :** un modèle précis, deux usages possibles, une incompatibilité documentée et un dossier livré. Si l’exemple n’existe pas avec les données accessibles, le classement perd sa pertinence ; on passe à une autre promesse.

Le travail documentaire permet d’arriver avec des mécanismes, des antécédents et des questions précises pour les workshops. Le produit, son code et ses tests restent à construire pendant l’événement selon les règles données.

