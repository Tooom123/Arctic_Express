# Arctic Express — index de la recherche

> Collecte du 2 décembre 2026 pour la **main track CREEM × Keenable**. Neuf subagents spécialisés mobilisés en trois vagues, avec au plus trois chercheurs délégués simultanément et le coordinateur. Préparation documentaire uniquement : aucune implémentation du projet du hackathon dans ce dépôt.

## Commencer ici

1. [Synthèse et concepts à comparer](maintrack_synthesis.md) : les croisements proposés, leurs concurrents, le payeur, la démo et les limites.
2. [Faisabilité CREEM/Keenable](sponsor_feasibility.md) : ce que les sponsors documentent réellement.
3. [Gagnants](../Winner.md), [projets et communautés](../viral_X_Reddit.md), [papiers](../papers.md) : corpus thématiques remis à jour.

## Dossiers et approfondissements

| Dossier | Ce qu’on y trouve |
| --- | --- |
| [Winner.md](../Winner.md) | Prix globaux, prix sponsor, finalistes et participants distingués ; sources, démos et repos lorsqu’identifiés |
| [viral_X_Reddit.md](../viral_X_Reddit.md) | Projets populaires, mécaniques d’interaction, critiques utilisateurs et signaux de demande |
| [papers.md](../papers.md) | Méthodes transférables, résultats contextualisés, limites des simulations et de la vérification |
| [Vidéos, LinkedIn et Reels](video_linkedin_reels.md) | Démos et récits de builders, métadonnées accessibles, prix officiels ou déclarés |
| [Organisateurs proches](local_winners_deep.md) | Prompt, Junction et Iterate Research ; résultats récents et fiches détaillées |
| [Concurrents, avec lecture de code](competitors_deep.md) | Lore, Votive, Verdict, Tekton, ReelTake, QualiFind, SmartCart et Procure-OS |
| [Sponsors](sponsor_feasibility.md) | Sandbox, crédits, usage, splits, accès restreints, historique, monitors et coûts |
| [Besoins et contre-exemples](user_needs_counterexamples.md) | Ce que disent les utilisateurs, concurrence déjà présente et objections au paiement |
| [Mécaniques atypiques](outlier_mechanics.md) | Inspirations éloignées du SaaS et nouvelles combinaisons |
| [Contre-vérification des preuves](evidence_review.md) | Relecture indépendante des affirmations qui changent nos conclusions |
| [Critique des concepts](maintrack_skeptic.md) | Classement subjectif, concurrence et conditions d’abandon d’une idée |

## Recherches exécutées et traçabilité

Les quatre grands axes initiaux ont chacun atteint au moins cent requêtes. Les suivis approfondissent les pistes nommées ; ils ne sont pas assimilés à de nouvelles plateformes entièrement explorées.

| Volet | Requêtes exécutées | Journal |
| --- | ---: | --- |
| Gagnants, première vague | 100 | [Requêtes gagnants](winners_queries.md) |
| X / Reddit / communautés | 107 | [Requêtes communautés](social_queries.md) |
| YouTube / LinkedIn / Reels | 116 | [Requêtes vidéo](video_queries.md) |
| Papiers et première vérification sponsors | 122, dont 104 académiques | [Requêtes techniques](technical_queries.md) |
| Besoins et contre-exemples | 12 | [Requêtes besoins](needs_queries.md) |
| Prompt / Junction / Iterate, approfondissement | 68 | [Requêtes locales](local_queries.md) |
| Concurrents et repos, approfondissement | 48 | [Requêtes concurrents](competitors_queries.md) |
| Sponsors, approfondissement | 52 | [Requêtes sponsors](sponsor_queries.md) |
| Mécaniques atypiques, troisième vague | 50 | [Requêtes atypiques](outlier_queries.md) |
| Contre-vérification indépendante | 28 | [Requêtes de revue](review_queries.md) |
| Contre-recherche des concepts | 28 | [Requêtes critiques](skeptic_queries.md) |

**731 soumissions de requêtes dans ces onze volets**, incluant les approfondissements et la revue. Les ouvertures/clics/lectures ne sont pas incluses. Les requêtes sont distinctes à l’intérieur des volets ; des recouvrements entre chercheurs sont possibles. Ce nombre ne signifie ni autant de projets, ni autant de sources fiables.

Les moteurs mutualisent les résultats d’un lot de quatre recherches. Lorsqu’un journal indique la première source du lot, il ne prétend pas attribuer cette source à chacune des quatre requêtes. Les recherches sans résultat et les pages inaccessibles sont conservées comme telles. Les captures brutes temporaires sont dans `/tmp/arctic-research/` ; les conclusions et journaux utiles restent dans ce dépôt.

## Ce qui a vraiment été vérifié

- Les palmarès officiels sont privilégiés pour les prix ; les fonctionnalités restent souvent décrites par les équipes.
- Des sources primaires, README et fichiers de code ont été lus. **Aucun prototype concurrent n’a été installé ni exécuté.**
- Le code actuel peut être différent du code présenté au hackathon. Les démos peuvent contenir des fixtures ou un opérateur humain ; ces limites sont signalées quand identifiées.
- Les articles scientifiques sont surtout étudiés par abstract, documentation et lectures ciblées. Leurs expériences ne sont pas reproduites.
- Une capacité documentée ne signifie pas qu’elle est activée sur notre compte ni qu’une intégration a été testée.

## Accès aux plateformes : portée réelle

Le skill **[Agent Reach](https://github.com/Panniantong/Agent-Reach)** a été utilisé pour le routage et le diagnostic des outils. Dans cette session, les accès natifs X/LinkedIn ne sont pas configurés ; les appels locaux Reddit/vidéo/Keenable échouent sur la résolution réseau. La recherche web publique et les pages accessibles ont servi de repli.

- **X** : posts indexés et, lorsque disponibles, miroirs ; pas de timeline native exhaustive.
- **Reddit** : résultats publics, plusieurs fils complets et commentaires ; pas d’API native authentifiée.
- **LinkedIn** : publications publiques et commentaires disponibles ; certains résultats ne sont lisibles que dans l’index.
- **YouTube** : descriptions et métadonnées accessibles ; pas de visionnage intégral ni de transcription complète revendiqués.
- **Instagram Reels** : recherches effectuées, aucun Reel exploitable obtenu. Cette absence n’est pas transformée en conclusion sur les projets.
- Une clé Keenable a été localisée avec l’autorisation donnée, sans être reproduite. Aucun résultat de recherche Keenable n’est revendiqué après l’échec réseau.

## Les conclusions à garder en tête

**Le résultat vendu doit être concret.** Réparer, décider, apprendre, explorer ou produire un objet documentaire donne une unité plus claire que « accéder à notre IA ».

**La surprise peut venir de l’interface et du mécanisme.** Une carte qui se révèle, un objet dont chaque pièce renvoie à une preuve, ou une expérience qui départage deux agents est plus lisible qu’une longue liste d’outils.

**La concurrence existe déjà.** Lore vend des recherches entre agents ; FixBot couvre la réparation ; des apps vendent déjà des guides de promenade et des simulateurs de négociation. Il faut nommer ce qui change dans notre proposition.

**CREEM est une contrainte de conception réelle.** Crédits natifs et metering sont utiles. Splits de collaboration, marketplace CREEM, séquestre et monnaie transférable sont des mécanismes différents ; ne pas les confondre. Voir les sources dans [le dossier sponsors](sponsor_feasibility.md).

**Le buzz apporte une piste, pas une preuve de business ni un classement du jury.** La recherche conserve aussi les critiques, les tentatives abandonnées et les fonctions simulées.


## Vérification finale du dossier

25 fichiers Markdown présents, liens locaux vérifiés sans cible manquante, 374 URL externes distinctes référencées dans le corpus et les journaux. Ce dernier chiffre ne signifie pas que chaque URL a été ouverte ou validée indépendamment. Recherche de motifs de clés/API sans secret détecté ; contrôle de différences Git sans erreur de format. Les changements sont enregistrés localement.
