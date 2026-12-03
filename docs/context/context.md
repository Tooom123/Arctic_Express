# CONTEXT.md — NS27 Arctic Express Hackathon

> **Mise à jour de recherche — 2 décembre 2026.** Lire [la synthèse](research/maintrack_synthesis.md) et [les capacités sponsors vérifiées](research/sponsor_feasibility.md) avant de choisir une idée. Les notes anciennes ci-dessous ne valent pas validation d’API ou d’éligibilité commerciale. Points corrigés : crédits/meters CREEM natifs ; splits réservés aux collaborations, pas aux marketplaces ; Time Machine Early Access à activer, avec couverture à vérifier ; SELECT extrait mais ne certifie pas les faits ; nouveaux Monitors sans reprise de l’historique. Ces fonctions sont documentées, non testées sur notre compte.


> Contexte complet pour Claude Code : à lire avant toute tâche sur ce repo.
> Dernière mise à jour : 2 décembre 2026 (veille du Ground Hack).
> Les informations marquées **[À CONFIRMER]** viennent de la doc publique ou de déductions, pas des organisateurs.

---

## 0. TL;DR pour l'agent

- **Hackathon** : NS27 Arctic Express (NS27 × Iterate × Aaltoes). Le 3 décembre 2026 a lieu le Ground Hack à Espoo, en Finlande, avec 200 hackers. Les 40 meilleurs montent ensuite dans un train vers la Laponie (4 au 6 décembre).
- **Équipe** : 3 personnes.
- **Track principal (le seul qui compte pour le top 40)** : **Keenable × CREEM**. Le sujet est libre, avec une contrainte non négociable : **le produit doit utiliser CREEM ET Keenable, et les deux doivent être au cœur du produit**.
- **Deadline de soumission** : **jeudi 3 décembre, 18:00 (heure d'Helsinki, UTC+2)**. Le dev commence à 09:30.
- **À soumettre** :
  - un repo GitHub **public**, sans aucun commit antérieur à l'événement ;
  - une vidéo démo de 2 min **sur YouTube** (obligatoire) ;
  - une courte description.
- **Barème** : 5 critères à 20 points :
  - exécution technique ;
  - intégration CREEM + Keenable ;
  - logique business ;
  - créativité ;
  - démo.
- **Priorités de dev** :
  1. une démo qui marche de bout en bout ;
  2. CREEM et Keenable indispensables au produit, pas décoratifs ;
  3. un pricing crédible et réellement encaissable via CREEM ;
  4. un code propre, avec un README qui crédite toutes les libs et API.
- **Mode CREEM** : toujours en **test mode** (`https://test-api.creem.io`) sauf décision explicite de l'équipe.

---

## 1. L'équipe

Nous sommes **3**, tous avec un profil tech, sans rôles figés. Les trois maîtrisent :

- Claude Code et Codex, utilisés en parallèle comme moteurs de développement ;
- les workflows agentiques : orchestration d'agents, outils, MCP, sous-agents ;
- le prototypage full-stack rapide sous contrainte de temps.

**Conséquences pour l'organisation du travail** :

- Découper le projet en **modules indépendants**, avec des interfaces et contrats d'API définis dès le début (types partagés, schémas JSON). Ainsi, trois agents de code peuvent avancer en parallèle sans conflits.
- Chaque module a son dossier et ses tests. On évite de modifier le même fichier à plusieurs.
- Les tâches sont réparties au fil de la journée selon les besoins, pas par spécialité.

Règle d'équipe : les 3 sont présents physiquement du début à la fin. L'équipe doit être créée sur la plateforme hackiterate (panneau « teams »), et chaque membre doit la rejoindre. Le minimum est de 3 personnes.

---

## 2. L'événement

### Organisateurs

- **NS27** : fondé par deux étudiants, Gleb Ershov et Arturs Zustars. Ils se décrivent comme une « scène permanente pour les meilleurs builders techniques d'Europe ». Leur concept est le *crucible* (le creuset) : de la vraie réflexion et du vrai livrable sous pression.
- **Iterate** : « Hackathons & Hiring ». Plus de 17 événements dans 9 villes, et la plateforme hackiterate.com, qui sert pour les soumissions. Ils ont un fort angle recrutement : le repo et la vidéo seront vus par des entreprises.
- **Aaltoes** (Aalto Entrepreneurship Society) : organise Junction et la série « Prompt », des hackathons d'agents IA par fonction métier.

### Chiffres

- Plus de 1 500 candidats venant de plus de 50 pays, et **200 sélectionnés**.
- **40** montent dans le train, soit environ 10 à 13 équipes.
- Côté jugement : environ 7 salles de 8 équipes, **14 finalistes** sur scène, puis le top 40.

### Lieux

- **Jour 1** : Startup Sauna, Puumiehenkuja 5, 02150 Espoo (campus Aalto, Otaniemi). Le workshop AWS a lieu sur la scène principale de la Design Factory.
- **Nuit du 3** (top 40 uniquement) : Omena Hotel, Lönnrotinkatu 13, Helsinki.
- **Train** : départ de Helsinki Central (Kaivokatu 1) vers Rovaniemi, environ 8 h de trajet. Le wifi VR est faible au nord de Tampere.
- **Laponie** : Kaamos Lodge (Kalliorinne 40, 95620 Aavasaksa), partenaire lieu Explore the North.

---

## 3. Planning détaillé

### Jour 1 — jeudi 3 décembre (Ground Hack, EET UTC+2)

| Heure | Étape | Importance |
| --- | --- | --- |
| 07:30 | Ouverture des portes et check-in | — |
| 08:30 | Lancement du Ground Hack (The Stage) | — |
| 09:00 | Présentation des challenges et briefs sponsors | Toute l'équipe |
| 09:30 | **Début du dev**, repo créé à ce moment-là | — |
| 10:30 | **Workshop CREEM** | À couvrir (au moins une personne) |
| 11:00–13:00 | Déjeuner chez Food & Co (A Bloc, Otaniementie 12, 2e étage) | Par roulement |
| 11:00–16:00 | Cold plunge et sauna (3e étage) | Optionnel |
| 11:30 | **Workshop Keenable** | À couvrir (au moins une personne) |
| 13:00 | Workshop AWS (Design Factory) | Optionnel |
| 14:00 | Workshop Boat (YC F26) | Optionnel (challenge annexe) |
| 15:00 | Workshop Verda | Optionnel (challenge annexe) |
| 16:30–17:30 | Dîner | Par roulement |
| **18:00** | **DEADLINE DE SOUMISSION** | — |
| 18:15 ou 19:30 | Pitchs du round 1 en salles de jugement **[À CONFIRMER : le planning dit 18:15, les règles disent 19:30]** | Toute l'équipe |
| 20:00 | Finale sur scène (14 équipes) | — |
| 21:00 | Annonce du top 40 | — |
| 22:00 | Car vers l'hôtel (top 40) | — |

Temps de dev effectif : 09:30 → 18:00, soit environ 8 h 30, moins les workshops et les repas.

### Jour 2 — vendredi 4 décembre

- **Top 40** :
  - 07:30 : petit-déjeuner à emporter au Bär bar cafe (Fredrikinkatu 30) ;
  - 08:20 : départ du train depuis Helsinki Central ;
  - le reste du planning est communiqué au top 40 uniquement. D'après les annonces publiques, on code dans le train jusqu'à Rovaniemi (arrivée vers 16:46), puis car vers Kaamos Lodge, dîner et pitchs finaux.
- **Le nouveau challenge du train est annoncé à ce moment-là, et tout le monde repart de zéro.**
- **Les autres participants (Local Tour, optionnel)** :
  - sauna et piscine (Hitsaajankatu 14), groupe 1 de 09:00 à 11:00, groupe 2 de 11:00 à 13:00 ;
  - afterhack chez Antler (Merimiehenkatu 36 D) de 15:00 à 21:00.

### Jour 3 — samedi 5 décembre (Laponie, top 40)

- Planning réservé au top 40 : office hours, 1:1, sauna, dîner de gala.
- Concours photo toute la journée (meilleure photo et histoire de Laponie), avec annonce au gala.
- Interviews filmées au Ground Hack et à Kaamos Lodge.

### Jour 4 — dimanche 6 décembre

- Retour à Helsinki Central à 17:39. Il est recommandé de prendre un vol après 20:00.

Les mentors sont disponibles tout le week-end.

---

## 4. Règles du track principal : Keenable × CREEM

### Énoncé officiel (résumé fidèle)

> Le challenge est ouvert, avec une seule obligation : chaque équipe doit construire avec **CREEM et Keenable en même temps**. Au-delà, l'idée est entièrement libre.
> **La qualification pour le top 40 est basée strictement sur le track principal.**

### Les idées d'inspiration données par CREEM (« pas ce qu'on attend, juste de l'inspiration »)

1. **Pricing Lab**
   - L'agent prend une idée de produit ou une URL, puis trouve les concurrents les plus proches avec **Keenable Search**.
   - **Keenable SELECT** transforme leurs pages de prix en un seul tableau sourcé.
   - **Time Machine** montre l'évolution de ces prix dans le temps.
   - L'agent choisit ensuite un modèle de pricing et crée chaque offre dans une **sandbox CREEM, sans clés ni dashboard**.
   - Il lance des checkouts de test pour prouver que chaque offre marche.
   - Résultat : une boutique dont les prix viennent de données réelles, et dans laquelle on peut vraiment payer.
2. **Agent « ajoute les paiements à mon repo »**
   - On le pointe vers un repo GitHub. Il lit la doc de CREEM et celle du framework du projet via Keenable.
   - Il crée sa propre sandbox CREEM, écrit l'intégration checkout et webhooks, puis envoie des webhooks de test jusqu'à ce que tout passe.
   - Il rend une pull request avec un parcours de paiement qui marche.
   - Les développeurs paient à l'intégration via CREEM : l'agent vend exactement ce qu'il construit.
3. **Un agent qui vend à d'autres agents**
   - Un endpoint payant que d'autres agents IA appellent pour obtenir ce qu'ils ne trouvent pas facilement seuls : données d'entreprise enrichies, faits vérifiés, prix frais, le tout alimenté par Keenable.
   - Les agents appelants paient à la requête en **crédits CREEM** : les seuls clients sont des machines.
   - C'est un problème d'ingénierie difficile (comptage, crédits, fiabilité), et selon CREEM l'idée la plus tournée vers l'avenir des trois.

Les idées côté Keenable : « coming soon » (à surveiller sur la plateforme et au workshop de 11:30).

> ⚠️ Les jurys verront beaucoup de variantes de ces 3 idées. Si on part sur l'une d'elles, il faut un angle différenciant clair (marché précis, mécanique originale, profondeur technique).

### Barème du track principal (100 points)

| Critère | Points | Ce que le jury regarde | Implication pour le code |
| --- | --- | --- | --- |
| Exécution technique | 20 | Ça marche, le code est solide | Pas de mocks visibles dans le parcours démo. Gestion d'erreurs, retries, cache. Repo propre |
| Intégration CREEM + Keenable | 20 | **Les deux outils sont-ils au cœur du produit ?** | Le produit doit être inutile sans Keenable (données) et sans CREEM (monétisation). Ni l'un ni l'autre ne doit être un gadget |
| Logique business | 20 | Quelqu'un paierait-il ? Le pricing a-t-il du sens ? | Un vrai modèle de prix implémenté dans CREEM (crédits, abonnement, usage). Coût Keenable et LLM par unité vendue inférieur au prix |
| Créativité | 20 | Originalité de l'idée | S'éloigner des 3 idées d'inspiration ou les tordre fortement |
| Démo | 20 | Ça tourne ? | Un parcours démo de moins de 90 s, reproductible, avec données en cache en secours |

Les ventes et la traction ne rapportent **aucun point** au Ground Hack. On peut vendre, mais ça ne compte pas, et tout le monde repart de zéro pour le challenge du train.

### Format de présentation

- **Round 1** (18:15 ou 19:30, à confirmer) : environ 7 salles de 8 équipes. Chaque équipe a 3 min : 1:30 de pitch et démo (en live ou depuis l'enregistrement), puis 1:30 de questions. **Les 2 meilleures équipes de chaque salle vont en finale.**
- **Finale** (20:00) : 14 finalistes sur scène, 3 min de pitch plus 1 min de questions. Il faut être prêt dès que l'équipe est appelée.
- **21:00** : annonce du top 40.

### À soumettre (avant 18:00)

- [ ] Une vidéo démo de 2 min **publiée sur YouTube**, avec le lien dans la soumission. Une simple capture d'écran du produit suffit.
- [ ] Une courte description du projet.
- [ ] Le lien du **repo GitHub public**.
- [ ] Les challenges visés cochés (main track, plus éventuellement Boat et Verda).

---

## 5. Règles de soumission et contraintes pour le repo

1. **Tout est construit pendant l'événement, sans commit antérieur dans le repo.** Le repo est créé le 3 décembre après 09:30. On ne copie pas de code écrit avant l'événement.
2. Les libs open source, les API et les modèles pré-entraînés sont autorisés **s'ils sont crédités** : une section « Credits » obligatoire dans le README.
3. Tout le code et la démo doivent être soumis avant la deadline.
4. Il faut respecter la loi, les pratiques d'IA éthique et le code de conduite. **Aucune donnée utilisée sans consentement** : données publiques, synthétiques ou les nôtres.
5. Les API partenaires s'utilisent selon leurs conditions d'utilisation.
6. Les organisateurs peuvent disqualifier une équipe pour violation des règles ou jeu déloyal.

**Code de conduite (résumé)** : courtoisie envers tous, tolérance zéro pour les comportements dégradants, menaçants ou discriminatoires, compétition loyale (aider, partager, ne pas saboter), respect du lieu et du matériel, bien-être avant la victoire, et signalement confidentiel aux organisateurs.

### Conventions de code pour Claude Code

- **Secrets** : uniquement dans `.env`, qui est dans `.gitignore`. Fournir un `.env.example`. Le repo étant **public**, aucune clé ne doit jamais être commitée.
- **CREEM** : test mode par défaut (clé `creem_test_...`, base `https://test-api.creem.io`).
- **Webhooks CREEM** :
  - toujours vérifier la signature (HMAC-SHA256) ;
  - rendre le handler idempotent (dédoublonner par id d'événement ou de checkout) ;
  - répondre 200 rapidement.
- **Keenable** :
  - mettre en cache les résultats (fichier JSON ou SQLite) pour la démo et pour économiser les crédits ;
  - prévoir un mode `DEMO_MODE=cached` qui rejoue des réponses enregistrées si le réseau tombe.
- **Logs lisibles** : chaque étape de l'agent est affichée dans l'UI, ce qui vaut un point fort en démo.
- **README** : pitch en une ligne, schéma d'architecture, installation en moins de 5 commandes, parcours de démo, section **Credits** (CREEM, Keenable, Anthropic, libs).
- Petits commits fréquents avec des messages clairs : le jury et les recruteurs lisent l'historique.

---

## 6. Challenges annexes (ne comptent pas pour le top 40)

### Challenge 1 — Boat : « Anti-SaaS, construisez quelque chose d'absurdement technique »

- **Objectif** : l'inverse d'un SaaS B2B, le projet qui fait dire à un autre ingénieur « comment c'est même possible ? ». Plusieurs pistes :
  - descendre dans la stack ;
  - retirer des couches ;
  - battre la baseline que tout le monde utilise ;
  - faire travailler une flotte de machines sur quelque chose qu'aucun laptop ne peut faire seul.
- **Calcul** : les sandboxes Boat, soit une VM poussée à sa limite, soit des centaines de VM forkées qui travaillent ensemble.
- **Ce que fournit Boat** :
  - des VM Ubuntu complètes (pas des conteneurs), prêtes en quelques secondes, avec Docker, Node, Python, Go, Rust et les agents de code habituels déjà installés ;
  - des tailles jusqu'à **xlarge : 16 vCPU, 32 Go de RAM, 251 Go de disque**. **Aucune taille n'a de GPU : c'est un jeu CPU** ;
  - le fork d'une sandbox en plusieurs, avec un prompt différent pour chaque copie, et stop / resume avec snapshots ;
  - une adresse IPv6 publique et des URL publiques pour les ports de chaque sandbox, **sans facturation de l'egress** ;
  - une CLI, une API REST et des SDK Python et TypeScript.
- **Exigences** :
  - Boat fait partie du fonctionnement du projet : le calcul, la flotte ou l'arbre de forks tourne sur Boat, pas seulement la démo ;
  - **il faut des chiffres** : chaque affirmation (« plus rapide », « plus petit », « plus grand ») vient avec une baseline et un script qu'on peut relancer ;
  - le projet est construit pendant le hackathon.
- **Idées proposées par Boat** :
  - une synchronisation cloud ↔ local pour des essaims de centaines d'agents ;
  - une simulation où chaque VM est un acteur avec son propre processus, réseau et état ;
  - « Delete the stack » : un moteur d'inférence, une base de données ou un serveur écrit sans les couches habituelles (assembleur brut, sans libc, unikernel) qui bat l'outil standard sur la même VM Boat. llama.cpp sur CPU est une cible jugée équitable.
- **Jugement** : 50 % profondeur technique et dépassement des limites (gains mesurés face à une vraie baseline), 50 % explication et démonstration live. Kirill (CTO de Boat) juge toutes les équipes le jeudi avant les pitchs du round 1.
- **Prix** : 10 000, 5 000 et 2 500 USD en crédits Boat par équipe, plus un an de plan Boat et un objet offert par équipe gagnante.
- **Crédits pour le hackathon** : contacter Kirill.
- **Arbitrage** : on ne le fait que si le projet principal intègre naturellement Boat (par exemple une flotte d'agents Keenable sur des VM forkées). Sinon, on reste concentré sur le main track.

### Challenge 2 — Verda

- Une prime pendant le Ground Hack uniquement (pas dans le train), avec **10 000 € partagés entre les 3 premiers**.
- Le détail sera donné au workshop Verda de 15:00 **[À CONFIRMER]**.
- Verda est un cloud GPU européen et souverain (ex-DataCrunch, Helsinki), avec Verda Inference compatible OpenAI. Ses challenges passés étaient très techniques et mesurés (kernels, leaderboard d'inférence).

---

## 7. Sponsors et partenaires : fiches détaillées

### Vue d'ensemble

| Rôle | Partenaires | Ce que ça veut dire pour nous |
| --- | --- | --- |
| **Track principal (obligatoire)** | CREEM, Keenable | Au cœur du produit, notés sur 20 points |
| Challenges annexes | Boat, Verda | Prix séparés, ne comptent pas pour le top 40 |
| Partenaire outil et workshop | AWS (Kiro) | Optionnel |
| Sponsors outils (crédits pour construire) | Anthropic, Lovable, Framer, Vercel | À utiliser pour aller vite, aucune obligation d'intégration |
| Investisseurs | Project A, Transition | Jury et réseau, pitch « startup » |
| Écosystème | UnternehmerTUM, Start Munich, Gründungsmagnet, Enfuce, Maria 01, Hanken Business Lab, Startup Foundation 107 | Réseau |
| Lieu | Explore the North (Kaamos Lodge) | — |

### 7.1 CREEM — track principal

**Ce que c'est** : un Merchant of Record (MoR) pour SaaS et produits IA, basé à Tallinn. CREEM est le vendeur légal : il gère les paiements, la TVA et les taxes mondiales, la conformité, les remboursements, les litiges et les revenue splits. Ses frais publics sont d'environ 3,9 % + 0,40 USD par transaction.

**Actualité** :
- seed de 5 M€ en septembre 2026 ;
- **CREEM 2.0** : un agent peut configurer toute la facturation à partir d'un prompt, puis surveiller et optimiser la boutique ;
- prise en charge de la facturation à l'usage, des wallets de crédits, des abonnements par siège et des stablecoins ;
- leur vision est l'**« agent-operated billing »**, avec l'affiliation, l'analytics et les canaux marketing à venir.

**Ce qu'ils veulent voir** : des produits qui encaissent dès le jour 1, des agents qui pilotent la monétisation, et des usages « agentiques » du paiement (agents qui achètent ou vendent, crédits, comptage).

#### Référence technique CREEM

| Élément | Valeur |
| --- | --- |
| API live | `https://api.creem.io` (préfixe `/v1`) |
| API de test (sandbox) | `https://test-api.creem.io` (préfixe `/v1`) |
| Auth | En-tête `x-api-key: <clé>` |
| Préfixe des clés | `creem_test_...` = test, `creem_...` = live |
| Montants | **Entiers en centimes** (1000 = 10,00). Devise en code ISO majuscule (`USD`, `EUR`) |
| Documentation | https://docs.creem.io (index LLM : https://docs.creem.io/llms.txt) |
| Skill pour agents | https://docs.creem.io/skills/creem-api/Skill.md (avec REFERENCE.md, WEBHOOKS.md, WORKFLOWS.md) |

Les environnements test et live sont totalement isolés : il faut des produits, des clés et des webhooks séparés.

**Endpoints principaux** :

```
# Checkouts
POST   /v1/checkouts                         # créer une session de checkout -> renvoie checkout_url
GET    /v1/checkouts?checkout_id={id}

# Products
POST   /v1/products                          # créer un produit
GET    /v1/products/{id}
GET    /v1/products/search                   # lister

# Customers
GET    /v1/customers?customer_id={id}
GET    /v1/customers?email={email}
GET    /v1/customers/list
POST   /v1/customers/billing                 # lien du portail client (customer_portal_link)

# Subscriptions
GET    /v1/subscriptions?subscription_id={id}
POST   /v1/subscriptions/{id}                # update (items[{id, units}], update_behavior)
POST   /v1/subscriptions/{id}/upgrade        # product_id, update_behavior
POST   /v1/subscriptions/{id}/cancel         # mode: immediate | scheduled
POST   /v1/subscriptions/{id}/pause
POST   /v1/subscriptions/{id}/resume

# Licenses
POST   /v1/licenses/activate                 # key, instance_name -> instance.id
POST   /v1/licenses/validate                 # key, instance_id -> status active|inactive|expired|disabled
POST   /v1/licenses/deactivate

# Discounts
POST   /v1/discounts
GET    /v1/discounts?discount_id={id} | ?discount_code={code}
DELETE /v1/discounts/{id}/delete

# Transactions
GET    /v1/transactions?transaction_id={id}
GET    /v1/transactions/search
```

**Valeurs de `update_behavior`** : `proration-charge-immediately`, `proration-charge`, `proration-none`.

**Corps d'un checkout** (`POST /v1/checkouts`) :

```json
{
  "product_id": "prod_xxx",
  "request_id": "notre-id-de-suivi",
  "units": 1,
  "discount_code": "OPTIONNEL",
  "customer": { "email": "client@example.com" },
  "success_url": "https://notre-app/success",
  "metadata": { "user_id": "u_123", "credits": 100 }
}
```

La réponse contient `id`, `status` et `checkout_url` : c'est cette URL qu'on montre à l'utilisateur.

**Paramètres ajoutés à la `success_url`** : `checkout_id`, `order_id`, `customer_id`, `subscription_id` (si récurrent), `product_id`, `request_id`, `signature` (HMAC, à vérifier).

**Création de produit** (`POST /v1/products`) **[À CONFIRMER dans REFERENCE.md]** : `name`, `description`, `price` (centimes), `currency`, `billing_type` (`onetime` ou `recurring`), `billing_period` (`every-month`, `every-year`…). Des options de taxe existent aussi.

**Webhooks** :
- en-tête : `creem-signature` ;
- vérification : HMAC-SHA256 du **corps brut** avec le secret webhook (`CREEM_WEBHOOK_SECRET`), encodé en hexadécimal, puis comparé à l'en-tête en temps constant ;
- champs du payload : `eventType`, `object` ;
- événements :
  - `checkout.completed` ;
  - `subscription.active`, `subscription.paid`, `subscription.canceled`, `subscription.expired`, `subscription.trialing`, `subscription.paused`, `subscription.update` ;
  - `refund.created`, `dispute.created`.

```ts
// Vérification de signature (Node)
import crypto from "node:crypto";
export function verifyCreem(rawBody: string, signature: string, secret: string) {
  const expected = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
}
```

```python
# Vérification de signature (Python)
import hmac, hashlib
def verify_creem(raw_body: bytes, signature: str, secret: str) -> bool:
    expected = hmac.new(secret.encode(), raw_body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, signature)
```

**Cartes de test** :

| Carte | Résultat |
| --- | --- |
| `4111 1111 1111 1111` | Paiement accepté |
| `4507 9900 0000 0028` | Refusé |
| `4507 9900 0000 0010` | Fonds insuffisants |

Ces cartes acceptent n'importe quelle date future, n'importe quel CVV et n'importe quelle adresse.

**Codes d'erreur** : 400 (requête invalide), 401 (clé invalide), 403 (permissions ou limite), 404, 429 (rate limit), 500.

**SDK et outils** :
- SDK TypeScript `creem` :
  ```ts
  import { Creem } from "creem";
  const creem = new Creem({ apiKey: process.env.CREEM_API_KEY!, server: "test" });
  const checkout = await creem.checkouts.create({ productId: "prod_xxx", successUrl: "https://..." });
  ```
- Adaptateur Next.js `@creem_io/nextjs` : `Checkout({ apiKey, testMode: true, defaultSuccessUrl })` et `Webhook({...})` comme route handlers.
- **CLI** : `brew tap armitage-labs/creem && brew install creem`, ou via npm (Node 22 ou plus). Le mode est détecté par le préfixe de la clé. Commandes utiles :
  ```bash
  creem login --api-key creem_test_xxx
  creem whoami --json
  creem products list --json
  ```
  `CREEM_API_KEY` dans l'environnement est prioritaire sur le login.
- **MCP** : `npx -y --package creem -- mcp start --api-key creem_test_xxx --server-index 1` (index 1 = serveur de test).
- Il existe aussi des intégrations « Creem dans Claude / ChatGPT » pour gérer une boutique en conversation.

**Fonctions clés à exploiter** :
- **Crédits ou usage** : pertinents pour la facturation par requête et l'idée « agent qui vend à des agents ». Les endpoints exacts de crédits et d'usage-based billing sont **[À CONFIRMER au workshop CREEM de 10:30]**. Repli : des packs de crédits vendus en one-time (produit « 100 crédits »), et un solde tenu dans notre base, incrémenté par le webhook `checkout.completed`.
- **Sandbox « sans clés ni dashboard »**, mentionnée dans l'idée Pricing Lab : il existe probablement un mode de provisioning de sandbox pour agents. **[À CONFIRMER au workshop]**.

**Questions à poser au workshop CREEM** :
- Comment créer une sandbox sans dashboard ?
- Quelle API pour les crédits ou la facturation à l'usage ?
- Comment fonctionnent les revenue splits ?
- Y a-t-il des limites de rate en test ?
- Comment les juges vérifient-ils l'intégration ?

### 7.2 Keenable — track principal

**Ce que c'est** : une infrastructure de recherche web pour les labs IA et les agents. L'index est indépendant, avec plus de 100 milliards de documents et une latence p95 inférieure à 250 ms (selon l'éditeur).

**Actualité** :
- seed de 26 M USD (Accel, Conviction) en 2026 ;
- fondateurs : Andrey Styskin, Matthias Petri, Ilya Gusev ;
- produits : **Search, Fetch, SELECT** (SQL sur le web) et **Time Machine** (recherche dans le passé).

**Ce qu'ils veulent voir** : des agents dont la valeur vient du web frais, sourcé et structuré. Plutôt que les « dix liens bleus », on interroge le web comme une base de données, et on va chercher la longue traîne.

#### Référence technique Keenable

| Élément | Valeur |
| --- | --- |
| Base URL | `https://api.keenable.ai` |
| Auth | En-tête `X-API-Key: keen_...`, clé créée dans la console (keenable.ai/console, app.keenable.ai) |
| Sans clé | Endpoints `/public` : gratuits, limités par IP, en-tête `X-Keenable-Title: <nom de l'app>` **obligatoire** (sinon `400 Missing app identifier`) |
| Paiement à l'appel | x402 (USDC sur Base) : `/v1/x402/search`, `/v1/x402/fetch`, `/v1/x402/select` |
| Crédits | 1 crédit = 0,004 USD. Le champ `usage` dans la réponse des appels avec clé donne le coût et le solde |
| Documentation | https://docs.keenable.ai (index : https://docs.keenable.ai/llms.txt) |
| SDK | Python `pip install keenable`, Node `npm install keenable`, Rust `cargo add keenable`, Go `github.com/keenableai/keenable-sdk/go`. Ils lisent `KEENABLE_API_KEY` et offrent `to_context()` / `toContext()` pour une sortie citable |

**Search** : `POST /v1/search` (ou `GET`), et `POST /v1/search/public` sans clé.

| Paramètre | Type | Détail |
| --- | --- | --- |
| `query` | string, requis | Langage naturel. Opérateurs : `"phrase exacte"`, `site:`, `OR`, `-` / `NOT`, `( )` |
| `mode` | string | `pro` (par défaut, meilleur ranking) ou `realtime` (le plus rapide) |
| `site` | string | Restreint à un site (sous-domaines inclus, un chemin restreint encore) |
| `exclude_domains` | string[] | Jusqu'à 1 000 hôtes à exclure |
| `published_after` / `published_before` | string | Date, timestamp ou delta relatif (`7d`) |
| `acquired_after` / `acquired_before` | string | Date d'indexation par Keenable |
| `query_time` | string | **Point-in-time** : ignore les pages acquises après ce moment. Ce n'est pas un filtre de récence |
| `max_results` | int | 1 à 50 (10 par défaut) |
| `snippet_max_length` | int | 180 à 10 000 |
| `objective` | string | Objectif de la recherche, utilisé pour le ranking |
| `session_id` | string | Pour regrouper les requêtes |
| `moderation` | string | `moderate` ou `strict` |
| `disable_cards` | bool | Remplace les « cards » Keenable par des pages web |

Réponse : `results[]` avec `title`, `url`, `snippet` (markdown), `published_at`, `acquired_at`, plus `usage` pour les appels avec clé.

**Fetch** : `GET /v1/fetch?url=...` (ou `/v1/fetch/public`).

| Paramètre | Détail |
| --- | --- |
| `url` | Requis |
| `max_chars` | 50 000 par défaut |
| `live` | `true` pour récupérer la page en direct à la source (permet les URL non indexées) |
| `prompt` | Instruction d'extraction (2 000 caractères max) : un LLM lit la page et `content` ne contient que la réponse. Très utile pour extraire des prix |

Réponse : `url`, `title`, `description`, `author`, `content` (markdown), `published_at`.

**SELECT, le « web comme base de données »** :
- serveur MCP séparé : `https://select.keenable.ai/mcp` ;
- outils : `select` (une requête SQL read-only en dialecte DuckDB), `generate_html_report`, `revoke_html_report` ;
- fonctions SQL :
  - `WEB_SEARCH('q1','q2', published_after := '1d')`, qui renvoie une ligne par URL unique ;
  - `WEB_FETCH('https://...')` ;
  - `SEM_EXTRACT(col, 'description', champ := 'desc', evidence := true)`, qui extrait une valeur par ligne, avec citation de la source si `evidence := true` ;
  - `SEM_EXTRACT_ALL(...)`, qui extrait une liste de valeurs, à combiner avec `UNNEST` ;
  - `SEM_MATCH(col, 'prédicat')`, un booléen à utiliser dans le `WHERE` ;
  - `SEM_SCORE(col, 'requête')`, un score à utiliser dans le `ORDER BY` ;
  - `SEM_NORM(col, 'consigne')`, qui regroupe les valeurs équivalentes, à utiliser dans le `GROUP BY` ;
- chaque appel renvoie un **id de result set**, réutilisable dans un `FROM` pendant 30 jours, sans relancer de recherche ;
- prix : **0,10 USD par requête réussie**. Les requêtes prennent de quelques secondes à quelques minutes. Les tableaux de plus de ~50 000 caractères sont tronqués (il faut passer par l'id du result set). L'extraction ne vérifie pas les faits ;
- exemple de requête :
  ```sql
  SELECT SEM_NORM(product, 'merge editions') AS product,
         MODE(price_usd) AS price_usd, COUNT(DISTINCT url) AS sources
  FROM (
    SELECT url, UNNEST(SEM_EXTRACT_ALL(content, 'a pricing tier',
             product := 'product and tier name',
             price_usd := 'monthly price in USD, number only'), recursive := true)
    FROM WEB_SEARCH('AI meeting notes app pricing', 'meeting transcription pricing per month')
  )
  GROUP BY 1 ORDER BY sources DESC LIMIT 20
  ```

**Time Machine** : recherche et lecture du web tel que Keenable l'a capturé à un moment passé (paramètre `as_of`). C'est en **early access [À CONFIRMER au workshop : accès pour les participants ?]**. Repli : `query_time` sur Search pour la recherche point-in-time.

**MCP dans Claude Code** :

```bash
claude mcp add keenable --transport http https://api.keenable.ai/mcp --scope user
claude mcp add keenable-select --transport http https://select.keenable.ai/mcp --scope user
# avec clé : ajouter --header "X-API-Key: keen_xxx"
```

Les outils du MCP standard s'appellent `search_web_pages` et `fetch_page_content`.

**Erreurs** :
- 400 : paramètre invalide, ne pas relancer tel quel ;
- 401 / 403 : problème de clé ;
- 402 : crédits insuffisants, ne pas relancer, il faut recharger ;
- 422 : échec en amont, non facturé ;
- 429 : attendre la durée indiquée dans `Retry-After` ;
- 429 avec `public_domain_requires_api_key` : site qui nécessite une clé ;
- 5xx : relancer avec backoff.

**Questions à poser au workshop Keenable** :
- Accès à Time Machine pour les participants ?
- Crédits offerts ?
- Les « idées Keenable » du track ?
- Quotas de SELECT ?
- Quelle meilleure pratique pour les prix et les données d'entreprise ?

### 7.3 Boat — challenge annexe (voir section 6)

- Startup parisienne (société ASCII, YC), fondée par Anicet Nougaret.
- VM Ubuntu persistantes pour agents, avec un bureau virtuel à 60 fps et un navigateur. Régions : Allemagne, Finlande, France.
- Le TTL par défaut d'une sandbox est de 1 h, et il est modifiable. `stop` crée un snapshot et met la facturation en pause : les fichiers et services persistent, mais les processus lancés à la main doivent être relancés.
- Commandes CLI (toutes acceptent `--json`) :
  - `boat new` : crée une sandbox et renvoie le stream du bureau, une URL et l'IP ;
  - `boat ssh` / `boat scp` : shell distant et copie de fichiers ;
  - `boat exec` : lance une commande ;
  - `boat prompt` : lance Claude Code ou Codex dans la VM ;
  - `boat events` : récupère les messages et appels d'outils de l'agent ;
  - `boat host` : donne une URL HTTPS publique pour un port ;
  - `boat desktop` : ouvre le bureau virtuel ;
  - `boat fork` : forke une sandbox ;
  - `boat stop` / `boat resume` : arrête ou relance.
- Documentation : https://docs.boat.dev/ (en Markdown, indexée pour les agents).
- Workshop à 14:00. Contact pour les crédits : Kirill (CTO).

### 7.4 Verda — challenge annexe

- Cloud GPU européen et souverain (Helsinki, ex-DataCrunch) : B300/GB300, clusters, conteneurs serverless, **Verda Inference** (API compatible OpenAI, modèles open-weight).
- Série B de 189 M USD (septembre 2026), valorisation au-dessus de 1 Md USD. Énergie 100 % renouvelable et récupération de chaleur.
- Prime de 10 000 € au Ground Hack. Workshop à 15:00.

### 7.5 AWS — workshop et outils

- Bedrock, AgentCore (Runtime, Memory, Identity, Observability, Gateway, Browser, Code Interpreter), Kiro (IDE « spec-driven »), Strands Agents.
- **Workshop** : jeudi à 13:00 sur la scène principale de la Design Factory.
- **Prérequis à faire avant jeudi** (sur chaque machine qui ira au workshop) :
  ```bash
  curl -fsSL https://cli.kiro.dev/install | bash        # Kiro CLI
  curl -fsSL https://download.crew.kiro.dev/cli.sh | sh # Kiro Crew
  kiro-cli                                              # puis se connecter dans le navigateur
  ```

### 7.6 Anthropic — sponsor outil

- **100 USD de crédits Claude API par participant**, appliqués instantanément.
- Actifs du **jeudi 3 décembre à 08:00 au dimanche 6 décembre à 23:59 (heure d'Helsinki)**.
- Pour les réclamer : se connecter au compte Claude Console voulu, ouvrir le lien d'offre fourni sur la plateforme et remplir le formulaire. L'apparition des crédits peut prendre un peu de temps.
- **Prix en crédits API pour les équipes gagnantes** : 2 000 USD (1re), 1 500 USD (2e), 1 000 USD (3e).
- Usage : Claude Code pour développer. Claude peut aussi être le LLM de l'agent dans le produit, mais ce n'est pas un critère de jugement.

### 7.7 Lovable — sponsor outil

- Crédits via la page « participant resources » : https://community-hackathon-playbook.lovable.app/participant-resources#credits
- Usage possible : générer rapidement le front ou le dashboard de démo, synchronisé avec GitHub. Attention, le repo doit rester sans commit antérieur à l'événement.

### 7.8 Framer — sponsor outil

- **Plan Pro gratuit pendant un an** (valeur 360 USD). Réservé aux startups early-stage et aux **nouveaux utilisateurs Framer**.
- Pour en profiter : s'inscrire sur https://www.framer.com/startups/ en indiquant **« NS27 »** dans le champ « Partner ».
- Usage : la landing page du projet, montrée en ouverture de pitch.

### 7.9 Vercel — sponsor outil (cité sur le site de l'événement)

- Déploiement du front et de l'API en quelques secondes, avec des URL de preview à mettre dans la soumission.

### 7.10 Investisseurs

- **Project A** (Berlin, VC « opérationnel », fonds V de 325 M€) : thèmes IA, « future of autonomous work », fintech, défense, supply chain. Il aime les équipes techniques européennes qui automatisent du travail réel avec une économie unitaire claire.
- **Transition** (Londres, David Helgason, fonds II de 150 M USD) : infra IA, énergie, robotique, industrie, avec le cadre des Planetary Boundaries. Il aime ce qui réduit l'empreinte de l'IA. À ne pas confondre avec le « Transition VC » indien.

---

## 8. Pistes d'idées pour le track Keenable × CREEM

Critère de sélection : (a) Keenable est la source de valeur, (b) CREEM est le modèle économique, (c) ça se démontre en 90 s, (d) on se démarque des 3 idées d'inspiration.

| # | Idée | Rôle de Keenable | Rôle de CREEM | Différenciation | Risque |
| --- | --- | --- | --- | --- | --- |
| A | **Verified-facts API pour agents** (variante poussée de l'idée 3) : un endpoint que les agents appellent pour obtenir un fait vérifié par plusieurs sources (prix, dirigeant, date de levée…), avec un score de confiance et des citations | Search multi-requêtes, puis Fetch avec `prompt` pour extraire, puis vote entre sources indépendantes. `query_time` pour figer l'état | Crédits par requête, packs prépayés, clé API délivrée après le checkout | Mécanique de **consensus multi-sources** et score de confiance. Démo : un agent tiers (Claude) appelle notre API et paie | Comptage et crédits à construire correctement |
| B | **Price Radar** : on surveille les prix des concurrents d'un produit et on reçoit des alertes et un rapport quand quelqu'un change ses prix ou ses offres | SELECT pour le tableau sourcé des offres, Time Machine ou `query_time` pour l'historique et le diff | Abonnement mensuel par produit surveillé, et upgrade d'offre | C'est l'outil de veille continue, pas le pricing ponctuel de l'idée 1 | Proche de Pricing Lab, il faut un angle (secteur précis, diff visuel) |
| C | **Proof-of-claim pour le marketing** : on colle une landing page, l'agent vérifie chaque affirmation (« n°1 », « 2x plus rapide », prix des concurrents) contre le web et produit un rapport de conformité | Search et Fetch pour la vérification, SELECT pour les comparatifs | Paiement par audit (one-time), ou abonnement pour les agences | Cas d'usage original (risque légal, DSA, publicité comparative) | Vérification subjective : il faut des catégories claires |
| D | **Due-diligence express** : un mémo d'investissement sourcé sur une startup en 3 minutes, avec les écarts entre ce qu'elle disait il y a 6 mois et aujourd'hui | SELECT pour les concurrents et les levées, Time Machine pour les écarts | Rapport à l'unité, ou crédits pour les VC | Le jury final comprend des VC | Qualité des données sur les petites startups |
| E | **Pricing Lab amélioré** : l'idée 1 de CREEM, en plus profond (simulation de demande, A/B de prix avec checkouts de test, boutique publiée) | SELECT et Time Machine | Création automatique des offres et des checkouts de test | Exécution supérieure, mais faible créativité | Beaucoup d'équipes feront la même chose |

**Recommandation de départ** : **A** (le plus « futur » selon CREEM lui-même, et très technique) ou **B/C** si on veut une démo plus visuelle. Décision finale à 09:30, après les briefs et les idées Keenable.

### Architecture type (à adapter)

```
[UI Next.js / Lovable] ──> [API FastAPI ou Next.js API routes]
                                 │
         ┌───────────────────────┼─────────────────────────┐
         ▼                       ▼                         ▼
  [Agent (Claude)]        [Keenable]                 [CREEM]
  orchestration,          search / fetch(prompt) /   products, checkouts,
  outils, mémoire         SELECT / Time Machine      webhooks, crédits
         │                       │                         │
         └──────────> [DB SQLite/Postgres : users, crédits, cache Keenable, rapports] <──┘
```

Variables d'environnement (`.env.example`) :

```
KEENABLE_API_KEY=
CREEM_API_KEY=creem_test_
CREEM_WEBHOOK_SECRET=
CREEM_PRODUCT_ID_CREDITS_100=
ANTHROPIC_API_KEY=
APP_URL=
DEMO_MODE=live   # live | cached
```

---

## 9. Stratégie de la journée (3 personnes)

Les tâches ne sont pas attribuées à l'avance. On découpe en modules parallélisables et chacun prend le suivant disponible.

| Créneau | Objectif de l'équipe | Jalon à atteindre |
| --- | --- | --- |
| 09:00–09:30 | Briefs, puis décision de l'idée (30 min maximum) | Idée choisie, découpage en modules, contrats d'API écrits |
| 09:30–10:30 | Squelettes en parallèle : agent + Keenable, CREEM (produits, checkout), UI et repo | Un appel Keenable et un checkout de test qui marchent |
| 10:30–12:30 | Cœur de la valeur. **Workshops CREEM (10:30) et Keenable (11:30) à couvrir** | Parcours principal branché de bout en bout, même laid |
| 12:30–15:00 | Profondeur (SELECT, Time Machine, qualité), crédits et webhooks, logique business, polish UI | Version démontrable complète |
| 15:00 | **Gel des fonctionnalités** | Plus aucune nouvelle feature |
| 15:00–16:30 | Correction des bugs, mode `cached`, tests de paiement, README et crédits, **vidéo YouTube** | Vidéo en ligne, repo propre |
| 16:30–17:30 | Répétition du pitch, préparation des questions, slides | Pitch de 1:30 chronométré |
| 17:30–18:00 | **Soumission** (vidéo, description, repo public, challenges cochés), puis double vérification | Soumis avant 18:00 |

**Parallélisation avec les agents de code** : chacun pilote ses agents Claude Code ou Codex sur un module distinct, avec ses propres branches ou worktrees. On fusionne souvent, au moins toutes les heures. Les contrats d'interface sont écrits au début et ne changent qu'après accord de toute l'équipe.

### Pitch de 1:30 (round 1) puis 1:30 de questions

1. **Accroche (10 s)** : une douleur chiffrée.
2. **Démo (50 s)** : le parcours live, avec Keenable visible (sources, tableau) et un paiement CREEM qui aboutit (crédits débités ou débloqués).
3. **Business (20 s)** : prix, coût par unité (crédits Keenable + LLM), marge, client cible.
4. **Pourquoi nous et la suite (10 s).**

### Questions probables du jury

- Qu'est-ce qui empêche CREEM ou Keenable de le faire eux-mêmes ?
- Quel est le coût par requête et la marge ?
- Comment gérez-vous les erreurs d'extraction et la fiabilité des sources ?
- Qui paie, combien, et pourquoi maintenant ?
- Pourquoi Keenable plutôt que Google, Exa ou Tavily ? Arguments : point-in-time, SELECT, index indépendant.
- Comment gérez-vous la fraude et les abus des crédits ?

---

## 10. Après la qualification (top 40)

- Un **nouveau challenge est annoncé dans le train**, et tout le monde repart de zéro. On ne sait pas encore s'il faut garder le même projet.
- Le train dure environ 8 h, et le wifi est faible au nord de Tampere. Prévoir :
  - des eSIM ou cartes SIM finlandaises de deux opérateurs ;
  - un partage de connexion et des batteries externes ;
  - la doc en local ;
  - le mode `cached` ;
  - des traitements longs déportés sur des VM Boat, qui continuent pendant les zones blanches.
- Pitch final à Kaamos Lodge devant les entreprises et les investisseurs.

---

## 11. Checklist d'avant-match (soir du 2 décembre)

- [ ] Les 3 membres ont rejoint l'équipe sur hackiterate.
- [ ] Comptes CREEM créés, mode test activé, clé `creem_test_` récupérée, CLI CREEM installée.
- [ ] Compte Keenable créé, clé `keen_` récupérée, MCP `keenable` et `keenable-select` ajoutés à Claude Code, une requête testée.
- [ ] Lien de crédits Anthropic prêt (actif dès le 3 décembre à 08:00).
- [ ] Crédits Lovable réclamés. Framer Pro demandé si nouvel utilisateur (« NS27 » dans le champ Partner).
- [ ] Kiro CLI et Kiro Crew installés et connectés (si quelqu'un va au workshop AWS).
- [ ] Compte YouTube prêt pour publier la vidéo (non répertoriée, c'est suffisant).
- [ ] Organisation GitHub prête. Le repo ne sera créé que le jour J.
- [ ] Logiciel de capture d'écran installé.
- [ ] Chargeurs, multiprise, adaptateur. Vêtements grand froid si qualification.

---

## 12. Points ouverts [À CONFIRMER]

1. Heure du round 1 : 18:15 (planning) ou 19:30 (règles) ?
2. Les « idées Keenable » du track principal.
3. Accès à Keenable Time Machine pendant le hackathon.
4. API CREEM pour les crédits et la facturation à l'usage, et comment créer une sandbox CREEM « sans clés ni dashboard ».
5. Détails du challenge Verda.
6. Format et règles du challenge du train.

---

## 13. Liens utiles

- Plateforme du hackathon : hackiterate.com (invitation transmise par les organisateurs).
- Discord du hackathon : https://discord.com/invite/t96yNjetu
- CREEM : https://docs.creem.io, skill https://docs.creem.io/skills/creem-api/Skill.md, test mode https://docs.creem.io/getting-started/test-mode, webhooks https://docs.creem.io/code/webhooks, CLI https://docs.creem.io/code/cli
- Keenable : https://docs.keenable.ai, search https://docs.keenable.ai/api-reference/search, fetch https://docs.keenable.ai/api-reference/fetch, SELECT https://docs.keenable.ai/webql
- Boat : https://docs.boat.dev/
- Verda : https://verda.com
- Lovable (crédits) : https://community-hackathon-playbook.lovable.app/participant-resources#credits
- Framer (startups) : https://www.framer.com/startups/
- Événement : https://arctic.ns27hack.com/, https://www.ns27hack.com/mission
