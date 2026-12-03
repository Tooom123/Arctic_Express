# Faisabilité CREEM × Keenable — vérification des sponsors

> Recherche du 2 décembre 2026. **52 requêtes ciblées réellement exécutées**, suivies de lectures des documentations et du dépôt officiel CREEM. Voir [journal](sponsor_queries.md). Aucune API de paiement n’a été appelée, aucune clé utilisée, aucune fonctionnalité testée sur le compte de l’équipe.
>
> « Documenté » signifie que la source primaire décrit la fonction. Cela ne prouve ni son activation sur notre compte ni sa disponibilité pendant le hackathon.

## 1. Résultat décisif pour le choix du projet

Les sponsors permettent un produit ambitieux qui **fabrique et vend son propre résultat numérique** : dossier de restauration, expérience exploratoire, simulation, guide interactif, capacité d’agent ou rapport actualisé.

En revanche, la présence de crédits et de revenue splits ne permet pas de supposer un portefeuille transférable entre agents, un séquestre, le paiement de pièces physiques ou une place de marché ouverte à tous les vendeurs. Ces différences changent complètement la faisabilité de plusieurs inspirations.

## 2. CREEM : capacités confirmées par la documentation

### 2.1 Une sandbox sans compte est réelle et documentée

Le [fichier officiel sandbox.mdx](https://github.com/armitage-labs/creem/blob/main/packages/docs/ai/for-agents/sandbox.mdx) décrit :

- `POST https://test-api.creem.io/v1/sandboxes` sans clé préalable ;
- réponse avec `apiKey`, `storeId`, `claimToken`, `claimUrl` et `expiresAt` ;
- clé immédiatement utilisable sur les endpoints de test ;
- revendication de la boutique par un humain avant **7 jours** ;
- conservation de la boutique et de la clé test après revendication ;
- pas de reçus ni liens de portail envoyés aux acheteurs avant revendication ;
- `User-Agent` d’agent explicite et gestion de `429/Retry-After`.

**Conséquence de conception :** une démonstration « une demande → une offre numérique vendable → un paiement de test → un livrable » est plausible sans onboarding marchand préalable. Le passage au live reste une étape humaine de vérification ; il ne faut pas le présenter comme automatique.

### 2.2 Les wallets de crédits sont natifs

[Customer Credits](https://docs.creem.io/features/customer-credits/introduction) fournit création de compte, crédit, débit, lecture du solde et historique. Les unités sont personnalisables : crédits, points ou autre unité interne. Les montants sont des chaînes pour préserver la précision ; les écritures ont une clé d’idempotence. Les comptes peuvent être actifs, gelés ou fermés.

**Conséquence :** ne pas construire un ledger artisanal uniquement parce que l’ancien dossier supposait que CREEM ne faisait que le checkout. On peut montrer un solde et une consommation côté sponsor. En revanche, la réussite de la tâche, sa livraison et le lien entre utilisateur et compte restent des responsabilités de notre application.

**À tester pendant l’événement :** débit répété avec même clé, crédit après achat, solde insuffisant et accès avec la clé sandbox.

### 2.3 Mesurer un usage et le facturer sont deux opérations

La [documentation Usage-Based Billing](https://docs.creem.io/features/usage-based-billing) distingue événements, agrégations par meter et débit de crédits :

- ingestion d’événements dédupliqués par `event_id` ;
- compteurs `count`, `sum`, moyenne, minimum, maximum, unique ;
- débit explicite d’un wallet, ou règlement automatique via prix à l’usage sur un produit récurrent ;
- pour un client qui achète uniquement des packs, **le règlement automatique ne s’applique pas** : utiliser l’API de débit ;
- un solde insuffisant fait échouer le débit sans le réaliser ;
- les fenêtres automatiques sont des mois calendaires UTC ;
- un top-up seul ne déclenche pas forcément le règlement d’un usage en attente.

**Conséquence de conception :** pour un MVP « paie une mission », un pack et un débit explicite sont plus simples à expliquer qu’un abonnement avec une fenêtre de règlement. Ne pas débiter explicitement puis laisser un règlement automatique débiter le même usage.

### 2.4 Livraison de fichiers protégés

[File Downloads](https://docs.creem.io/features/addons/file-downloads) décrit des fichiers rattachés au produit, accessibles après achat depuis le reçu ou le portail, avec liens expirants et protection.

**Usage possible :** vendre un pack préparé ou un guide numérique. Pour un résultat généré spécifiquement après chaque mission, vérifier les possibilités de rattachement dynamique ; ne pas supposer que le simple add-on livre automatiquement un fichier différent par commande.

### 2.5 Revenue splits : collaboration, pas rail général de marketplace

[Revenue Splits](https://docs.creem.io/features/split-payments) documente la répartition à plusieurs bénéficiaires, par produit ou boutique, jusqu’à dix destinataires et 100 % de parts cumulées. Les bénéficiaires doivent rejoindre CREEM et vérifier leur boutique. La documentation indique **2 % de frais supplémentaires** et un mécanisme de reprise des parts lors d’un remboursement selon le réglage choisi.

Les [Merchant Terms, §10.9](https://www.creem.io/terms) réservent cette fonction aux collaborations et excluent son emploi pour créer ou exploiter une marketplace.

**Conséquence :** un collectif qui crée son propre guide et partage ses ventes est une piste cohérente à vérifier. « N’importe quel agent devient vendeur et les autres le paient via nos splits » ne découle pas de cette capacité.

### 2.6 L’Agentic Marketplace CREEM existe, avec accès limité

[Sell to AI Agents](https://docs.creem.io/features/agentic-marketplace) décrit le marketplace **de CREEM**, avec listing des produits d’une boutique et commandes normales. L’accès vendeur est **sur invitation et revue**. L’achat autonome est indiqué comme en cours de déploiement, et concerne les produits à achat unique.

Quatre modes de livraison sont décrits : licence, fichier, crédits, ou `seller_access` pour une clé créée par le vendeur. Ce dernier utilise `marketplace.grant.requested` avec provisionnement, recharge et révocation ; le vendeur doit passer un test de revue. Un échec de livraison peut entraîner le remboursement. Les add-ons ont une priorité : un produit de crédits ne livre pas en même temps notre propre clé API.

**Conséquence :** c’est une extension de distribution crédible pour une API payante. Notre démo ne doit pas dépendre de l’obtention immédiate d’une invitation ou d’une fonction en déploiement. Un checkout humain et un accès numérique après webhook constituent un parcours de secours explicable.

### 2.7 Remboursements : ne pas confondre argent et unités d’usage

Les [webhooks officiels](https://docs.creem.io/skills/creem-api/WEBHOOKS) décrivent `refund.created`. Le [changelog officiel de novembre](https://creem.featurebase.app/en/changelog) annonce aussi `credits.reversed` pour des crédits repris après remboursement ou reversal.

**Limite de vérification :** une documentation tierce décrit un endpoint de remboursement total, mais la présente recherche n’a pas confirmé le schéma complet de cet endpoint dans une référence primaire actuelle. Ne pas annoncer de remboursement partiel automatisé ou d’escrow sur cette base.

**Conséquence :** le modèle « crédit rendu quand une mission échoue » doit être défini comme une opération interne de compensation ; le remboursement bancaire est un autre flux. Le produit doit préciser ce qui se passe après un résultat incomplet.

## 3. Ce que CREEM accepte : contraintes qui éliminent de fausses pistes

La page [Account Reviews — Product guidelines](https://docs.creem.io/merchant-of-record/account-reviews/account-reviews) distingue :

| Catégorie | État indiqué |
| --- | --- |
| Logiciels/SaaS, PDF, assets, audio, vidéo | Exemples de produits numériques acceptables |
| Biens physiques | Prohibés |
| Produits opérant une marketplace ou des payouts clients financés par des marchands tiers | Prohibés |
| Valeur transférable, convertible en cash ou dépensable hors de notre produit | Prohibée ; crédits internes à notre produit autorisés |
| Listes de contacts scrapées, produits de données personnelles/background checks | Prohibés |
| Logiciels B2B de génération de leads/enrichissement | Restreints |
| Prestations de marketing, design, développement, conseil et services similaires | Restreints, revue renforcée |
| Produits génératifs IA | Restreints ; exigences de crédits et modération selon catégorie |
| Paris, marchés prédictifs, jeux avec cash prizes | Prohibés |

La même page exige pour le live une boutique examinée, produit opérationnel, domaine propre, prix et support visibles ; elle annonce habituellement un à deux jours ouvrés de revue.

**Conséquence :** le produit de recherche doit vendre sa propre valeur numérique. Les exemples ci-dessous évitent de supposer la vente d’un objet physique ou une prestation humaine instantanément approuvée. Le mode test démontre le parcours ; il ne constitue pas un agrément commercial.

## 4. Keenable : ce qui rend le produit différent

### 4.1 Search + Fetch

L’[index officiel des docs](https://docs.keenable.ai/llms.txt) décrit recherche et récupération de pages, avec accès sans clé. Le Fetch moderne est un appel POST acceptant plusieurs URLs et des options de contenu ; un appel HTTP réussi peut contenir des erreurs par URL. Un prompt de Fetch produit une extraction/synthèse du contenu, pas nécessairement une citation exacte.

**Conséquence :** conserver l’URL, le passage utile et l’état d’extraction. Le code provenant d’un ancien hackathon, avec un ancien GET Fetch ou un champ `description`, mérite une vérification avant réemploi.

### 4.2 SELECT : données structurées, pas vérité certifiée

[SELECT](https://docs.keenable.ai/select) utilise un serveur MCP distinct. Il combine recherches, récupération, extraction LLM, filtre et déduplication en requête DuckDB en lecture seule. `evidence := true` peut joindre les passages aux valeurs extraites. Les result sets sont conservés trente jours et réinterrogeables.

Les limites explicites comptent pour la démo : secondes à minutes par requête ; un rapport HTML prend aussi des minutes ; gros résultats affichés partiellement ; l’extraction **ne vérifie pas la vérité des sources**.

**Conséquence :** lancer une petite extraction intéressante, afficher ses lignes et preuves, puis faire une transformation métier réelle. Exemple : références de pièces → compatibilités → options écartées. Ne pas vendre simplement la table sous un autre logo.

### 4.3 Time Machine : activation préalable et couverture non exhaustive

[Time Machine](https://docs.keenable.ai/api-reference/time-machine) est une API Early Access séparée, avec activation par organisation. Sans activation, la documentation décrit un `403 Feature not enabled`.

Les endpoints modernes sont en POST sous `/v1/time-machine/` : search, fetch, versions. Le paramètre est `as_of` au format RFC 3339. Une version récupérée a été capturée au plus tard à cette date ; cela ne signifie pas que chaque page existe à toute date. Une absence peut donner `not_captured`. Le Fetch historique ne consulte jamais la page live. La liste de versions ne contient pas le texte ; il faut récupérer les captures voulues.

**Conséquence :** une démonstration dépendant d’un historique précis doit d’abord valider l’accès et la présence de deux captures utiles. Prévoir un produit valable même sans historique. L’ancien `query_time` du Search standard ne doit pas être confondu avec la garantie de capture de Time Machine.

### 4.4 Monitors : utile pour le produit, mauvais déclencheur spontané de démo

[Monitors](https://docs.keenable.ai/products/monitors) décrit deux modes : recherche de nouvelles pages sur un sujet et suivi d’une page. L’API exige une clé. Le suivi de page est en déploiement et peut répondre `monitor_option_not_supported`.

Un nouveau monitor de recherche commence vide, sans reprise de l’historique ; les résultats peuvent arriver quelques minutes à plusieurs heures plus tard. Il signale les nouvelles histoires selon le crawl et son filtrage, pas tous les changements du web. Le suivi de page compare les versions à une cadence définie et émet les changements jugés importants. Réception possible par webhook, polling ou runs.

**Conséquence :** établir un dossier avec Search/Fetch maintenant, puis proposer une surveillance optionnelle. Pour la démo, expliquer l’attente réelle et montrer un événement déjà enregistré pendant le hack, clairement daté.

## 5. Coûts : un modèle d’usage crédible

La [tarification Keenable](https://docs.keenable.ai/pricing) consultée indique :

- Search/Fetch sans clé : gratuits dans les limites publiques ;
- avec clé : allocation standard de 100 000 requêtes/mois, puis **4 USD/1 000** ;
- SELECT réussi : **0,10 USD** ;
- x402 : tarifs différents, notamment 0,01 USD par Search/Fetch ;
- certains comptes et contrats ont des conditions différentes : lire leur usage réel.

La [page de prix CREEM](https://www.creem.io/pricing) indique **3,9 % + 0,40 USD** par transaction réussie, sans forfait mensuel de base.

**Calcul illustratif de notre part, hors taxes, LLM, hébergement, remboursements et frais additionnels :**

| Parcours numérique | Coût Keenable hors allocation | Encaissement illustratif | Ce que cela démontre |
| --- | --- | --- | --- |
| 5 recherches + 10 Fetch | 0,06 USD | Mission à 3 USD : 2,483 USD après frais CREEM de base | Le coût LLM et la valeur livrée restent à mesurer |
| 1 SELECT | 0,10 USD | Pack à 10 USD : 9,21 USD après frais CREEM de base | Regrouper les usages amortit le fixe de paiement |
| 100 paiements séparés à 1 USD | Selon usage | 56,10 USD après frais de base sur 100 USD encaissés | Les micro-checkouts coûtent beaucoup |
| 1 pack à 100 USD | Selon usage | 95,70 USD après frais de base | Le prépaiement réduit le coût fixe par action |

Ces prix de vente ne sont pas validés. Ils montrent pourquoi des crédits prépayés peuvent être cohérents, sans prétendre qu’une requête utile vaut un montant universel.

## 6. Croisements inhabituels compatibles avec ces capacités

Les propositions suivantes sont des hypothèses pour la sélection collective, pas des designs approuvés ni des produits implémentés.

| Croisement | Action qui vaut un paiement | Keenable indispensable | Fonction CREEM substantielle | Limite à résoudre |
| --- | --- | --- | --- | --- |
| **Restauration d’objet abandonné × enquête documentaire** | Obtenir un dossier pour un modèle précis : compatibilités, alternatives, étapes et preuves | Manuels, projets existants et références qui changent le plan | Achat du dossier et crédits de recherche ; livraison après paiement | On vend le dossier, pas les pièces ; éviter les opérations dangereuses |
| **Brouillard de guerre × exploration locale** | Débloquer un parcours numérique personnalisé avec histoires et indices | Lieux, récits, contraintes et horaires sourcés | Pack d’expériences numériques et droit d’accès | Ne pas supposer la réservation d’activités physiques via CREEM |
| **Petit marché d’agents × scénario réel** | Acheter un scénario jouable ou une session d’exploration | Un changement extérieur sourcé affecte les règles | Pass de simulation, compteur de sessions ou profondeur | Les monnaies de simulation restent internes ; aucun cash-out |
| **Paprika × tutoriel technique transformé** | Une URL devient un plan manipulable : composants, budget, incompatibilités et options | Vérifier les références au-delà du tutoriel initial | Pack exportable / mission numérique | Valeur supérieure au résumé ; respecter droits sur la source |
| **Collectif créatif × dossier documentaire vivant** | Vendre un guide original qui reste lié à ses preuves | Recherche et mises à jour changent le guide | Vente du produit collectif ; partage de revenus entre collaborateurs vérifiés | Les splits ne créent pas un marketplace de contributeurs anonymes |
| **Co-STORM × apprentissage par contradicteur** | Session où des agents apportent preuves et objections puis livrent un résultat | Chaque rôle doit découvrir un fait qui change la conclusion | Crédits consommés par mission ou dossier terminé | Conversations bornées ; ne pas facturer du bavardage sans résultat |
| **Catalogue d’objets × capacité achetable par une machine** | Un agent achète un accès à une tâche spécialisée documentée | Recherche structurée spécifique à chaque appel | Wallet natif, débit, provisioning de clé si accès marketplace accordé | Marché déjà concurrentiel ; invitation marketplace non garantie |
| **Archive temporelle × décision réparée** | Expliquer comment une recommandation a changé et fournir une nouvelle option | Captures et preuves temporelles, si disponibles | Achat d’analyse puis abonnement de veille facultatif | Historique manquant et monitor non immédiat |

## 7. Questions précises à trancher au workshop

1. Les clés hackathon ont-elles Time Machine activé et le suivi de page Monitors déployé ?
2. La sandbox sans compte expose-t-elle bien les fonctions crédits/meters nécessaires dans ce contexte ?
3. Les vendeurs hackathon peuvent-ils accéder au marketplace CREEM, et quel parcours autonome est réellement activé ?
4. Quel type de produit numérique parmi nos pistes est accepté en test et pourrait passer au live ?
5. Les splits de démonstration entre boutiques test sont-ils disponibles, et comment montrer leur effet sans prétendre à un payout bancaire immédiat ?
6. Quel endpoint de remboursement et quels comportements de reversal sont disponibles sur la version API du hackathon ?

## 8. Ce qui reste non démontré

Aucune activation de compte, transaction, création de sandbox, extraction SELECT, capture historique, livraison de fichier ou révocation n’a été exécutée dans cette recherche. Les affirmations ci-dessus restent des **capacités documentées**, pas un compte rendu de tests d’intégration.

Les recherches génériques sur la doc donnent parfois peu de résultats ou des pages tierces obsolètes. Les faits de faisabilité retenus viennent des pages primaires ouvertes ; les échecs et résultats hors sujet restent dans le journal.

