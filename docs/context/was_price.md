# WAS-PRICE — Spec projet (candidat main track Keenable × CREEM)

> **Statut** : proposition à valider par l'équipe le 3 décembre à 09:00. Rien n'est codé ici (règle : aucun code avant 09:30 dans le repo du hack).
> **Dernière mise à jour** : 2 décembre 2026, soir.
> **Sources des API** : docs Keenable (Time Machine, Fetch POST) et CREEM (Customer Credits, Sandbox, Webhooks) lues le 2 décembre. Ce qui n'a pas pu être lu est marqué **[NON VÉRIFIÉ]**. Rien n'a été testé sur un compte.
> À lire avec [context.md](context.md), [la synthèse d'Emile](research/maintrack_synthesis.md) et [la faisabilité sponsors](research/sponsor_feasibility.md).

---

## 0. En une phrase

**Was-Price vérifie si une promo en ligne est réelle : on colle l'URL, Keenable Time Machine remonte l'historique de la page, et on rend un verdict prouvé et daté selon la règle européenne des 30 jours. Les vérifications se paient en crédits CREEM, pour des humains comme pour des agents de shopping.**

Exemple de verdict : « Annoncé −50 % (199 € → 99 €). Le 12 novembre, ce produit était déjà à 99 € (capture Keenable du 12/11 à 08:14 UTC). Réduction réelle selon la règle des 30 jours : 0 %. »

---

## 1. Le problème (et pourquoi maintenant)

### 1.1 La règle

- **Directive 98/6/CE, article 6 bis** (introduit par la directive « Omnibus » 2019/2161, applicable depuis le 28 mai 2022) : toute **annonce de réduction de prix** doit indiquer le **prix antérieur**, c'est-à-dire **le prix le plus bas pratiqué au cours des 30 jours précédant la réduction**.
- **CJUE, 26 septembre 2024, Aldi Süd (C-330/23)** : le pourcentage ou l'avantage annoncé doit être calculé **par rapport à ce prix antérieur le plus bas**, et pas par rapport à un prix plus élevé choisi par le vendeur.
- Exceptions possibles selon les États membres : biens périssables, produits en vente depuis moins de 30 jours, réductions progressives. **À gérer comme cas « non concluant », pas comme « faux ».**
- **Ce que la règle ne couvre pas** : la comparaison avec un **prix conseillé** (« PVC », « UVP », « RRP ») n'est pas une annonce de réduction au sens de l'article 6 bis. Elle relève des pratiques trompeuses, donc d'un autre régime. Notre extraction doit **distinguer les deux**.

### 1.2 La preuve que le problème est massif

- **Contrôle coordonné UE publié le 26 mars 2026** (Commission + autorités de 23 États membres, Islande, Norvège) sur **314 sites marchands** pendant le Black Friday et le Cyber Monday 2025 :
  - **environ 30 %** affichaient des réductions incorrectes au regard de la règle des 30 jours ;
  - 34 % affichaient des comparaisons de prix, dont **60 % sans expliquer l'origine du prix de référence** ;
  - 18 % utilisaient des tactiques de pression (compte à rebours, faux stocks limités).
  - Sources : [Commission européenne](https://commission.europa.eu/news-and-media/news/eu-check-reveals-misleading-sales-practices-online-2026-03-26_en?prefLang=it), [CCPC Irlande](https://www.ccpc.ie/news-and-media/news/article/2026/03/26/investigation-by-ec--ccpc-and-european-consumer-authorities-finds-1-in-3-traders-incorrectly-display-discounts-online-during-black-friday-sales), [Pinsent Masons](https://www.pinsentmasons.com/out-law/news/online-retailers-offered-incorrect-discounts-black-friday-sales).
- **Timing** : le Black Friday 2026 était le **27 novembre**, le Cyber Monday le **30 novembre**. Le hackathon a lieu **3 jours après**. Les promos et leurs historiques sont frais.

### 1.3 Ce qui existe déjà (et pourquoi on est différents)

| Existant | Ce qu'il fait | Limite |
| --- | --- | --- |
| Apps Shopify / Magento / PrestaShop « Omnibus » ([exemple](https://apps.shopify.com/omnibus-price-compliance), Amasty, Omnibus Price Guard…) | Affichent le prix le plus bas sur 30 jours **dans sa propre boutique** | Le marchand s'audite lui-même, à partir de sa propre base. Pas d'audit externe, pas de preuve indépendante. |
| Keepa, CamelCamelCamel, historiques des comparateurs | Historique des prix | Limités à Amazon ou à leur catalogue, pas d'analyse juridique de l'annonce. |
| Contrôles des autorités | Audit manuel ponctuel | Manuel, 314 sites en une campagne par an. |

**Notre différence** : audit **externe** de **n'importe quelle URL**, avec **preuves datées par un tiers** (captures Keenable), **verdict selon la règle exacte**, et **à l'échelle** (SELECT pour scanner un site entier ou une catégorie).

---

## 2. Qui paie (et combien)

| Client | Pourquoi il paie | Offre CREEM |
| --- | --- | --- |
| **Marchands e-commerce** (cible n°1 du pitch) | (a) Auditer **ses concurrents** : en Allemagne, une fausse promo concurrente s'attaque au titre de la concurrence déloyale (UWG). (b) S'auto-auditer **avant** une campagne, avec une preuve indépendante. | Pack de vérifications + abonnement « veille concurrents » |
| **Marketplaces** | Elles doivent surveiller les pratiques de leurs vendeurs tiers. | Abonnement volume / API |
| **Associations de consommateurs, comparateurs, journalistes** | Enquêtes Black Friday, contenus « fausses promos ». | Packs de crédits |
| **Agents de shopping** (machines) | Éviter de recommander une fausse bonne affaire à leur utilisateur. | API à la vérification, crédits CREEM |
| Consommateurs | Curiosité, vérifier avant d'acheter. | Quelques vérifications gratuites (acquisition), pas la cible de revenu |

**Prix proposés (hypothèses à présenter, pas validées)** :
- **Starter** : 20 vérifications pour **9 €** (0,45 € / vérification).
- **Pro** : 200 vérifications pour **49 €** (0,25 €).
- **Veille concurrents** : **29 € / mois**, jusqu'à 50 URLs surveillées.
- **API agents** : packs de crédits identiques, 1 crédit = 1 vérification.

---

## 3. Le produit

### 3.1 Parcours humain (UI web)

1. **Coller une URL** de page produit en promo.
2. **Log en direct** des étapes de l'agent : lecture de la page actuelle, liste des captures historiques, lecture des captures, calcul.
3. **Verdict** avec :
   - le prix actuel, le prix barré annoncé et le % annoncé ;
   - une **frise sur 30 à 60 jours** avec chaque prix capturé (un point par capture, cliquable vers le texte de la capture) ;
   - le **prix de référence légal** (le plus bas dans les 30 jours précédant le début de la promo) ;
   - la **réduction réelle** ;
   - le **niveau de preuve** (nombre de captures, couverture de la fenêtre).
4. **Export** du rapport (lien partageable ou PDF), avec les URLs et dates de capture.
5. **Mode scan** (Pro) : un domaine ou une catégorie, SELECT liste les promos, on vérifie les N premières, et on obtient un tableau « réelle / gonflée / fausse / non concluante ».

### 3.2 Parcours agent (API + MCP)

```
POST /api/v1/check
Headers: Authorization: Bearer <clé API client>
Body: { "url": "https://shop.example/produit-x", "country": "DE" }

200 → {
  "check_id": "chk_…",
  "verdict": "FAKE" | "INFLATED" | "GENUINE" | "INCONCLUSIVE" | "NOT_A_REDUCTION",
  "claimed":  { "current_price": 99.00, "was_price": 199.00, "claimed_discount_pct": 50, "currency": "EUR", "was_price_kind": "previous_price" | "rrp" | "unknown" },
  "reference": { "lowest_price_30d": 99.00, "window_start": "…", "window_end": "…", "promo_start_estimate": "…" },
  "real_discount_pct": 0,
  "evidence": [ { "acquired_at": "2026-11-12T08:14:00Z", "price": 99.00, "source": "keenable_time_machine", "excerpt": "…99,00 €…" } ],
  "evidence_quality": { "captures_in_window": 6, "coverage_days": 24 },
  "credits": { "charged": 1, "remaining": 17 }
}
402 → { "error": "insufficient_credits", "checkout_url": "https://…creem…" }
```

- Exposé aussi en **outil MCP** `check_discount(url, country)`, pour qu'un agent Claude l'appelle directement dans la démo.
- Un **402 avec un `checkout_url` CREEM** permet à l'agent (ou à son humain) de recharger : c'est le pont « agents qui paient » de la démo.

---

## 4. L'algorithme de verdict (le cœur technique)

### 4.1 Étapes

```
1. LIRE LA PAGE ACTUELLE
   Keenable POST /v1/fetch
     urls: [url]
     retrieval: { max_age_hours: 0 }          ← lecture live (sku "fetch.live")
     content: { schema: PRICE_SCHEMA }         ← extraction structurée côté Keenable, sans surcoût
   → current_price, was_price, was_price_kind, claimed_discount_pct, currency, variant_hint
   Si pas d'annonce de réduction → NOT_A_REDUCTION (pas de débit, ou débit selon politique)
   Si was_price_kind = "rrp" → verdict séparé « comparaison au prix conseillé », hors règle des 30 jours

2. LISTER LES CAPTURES
   Keenable POST /v1/time-machine/versions
     url, from: now − 60 j, to: now, collapse: "day", limit: 100   ← gratuit (0 $)
   → versions[] (acquired_at uniquement, du plus récent au plus ancien)
   Si 0 version → INCONCLUSIVE (« jamais capturée »), crédit rendu

3. LIRE UNE SÉLECTION DE CAPTURES
   Choisir au plus N = 10 versions, réparties sur la fenêtre (≈ 1 tous les 5-6 jours, + les plus proches de la date de début de promo)
   Keenable POST /v1/time-machine/fetch
     urls: [url], as_of: <acquired_at de la version>, content: { max_chars: 20000 }
   (1 appel par version, car 1 as_of par appel ; en parallèle, limite 20 req/s)
   → content (markdown) ; status ok | not_captured | no_content | failed

4. EXTRAIRE LE PRIX DE CHAQUE CAPTURE
   Time Machine n'a PAS de content.schema → extraction par notre LLM (Claude, petit modèle)
   Pré-filtrage regex des zones contenant des montants (€, EUR, prix) pour réduire les tokens
   Sortie validée par schéma (Zod/Pydantic) : { price, was_price?, currency, in_stock?, confidence }

5. ESTIMER LE DÉBUT DE LA PROMO (t0)
   Remonter les captures depuis la plus récente : t0 = première capture où le prix promo actuel apparaît
   ET où un prix barré / badge promo est affiché. Si ambigu → hypothèse prudente et marquée.

6. CALCULER LE PRIX DE RÉFÉRENCE
   Fenêtre légale = [t0 − 30 j, t0[
   reference = min(prix capturés dans la fenêtre)
   real_discount_pct = (reference − current_price) / reference × 100

7. DÉCIDER
   GENUINE       : was_price ≈ reference (tolérance ±1 %) et real_discount ≈ claimed
   INFLATED      : real_discount > 0 mais < claimed − 5 points
   FAKE          : real_discount ≤ 0 (le prix « promo » était déjà pratiqué)
   INCONCLUSIVE  : < 3 captures exploitables dans la fenêtre, ou couverture < 10 jours,
                   ou variantes / devises incohérentes, ou exception légale probable
```

### 4.2 Schéma d'extraction (Fetch live)

```json
{
  "type": "object",
  "properties": {
    "product_name":       { "type": "string" },
    "current_price":      { "type": "number" },
    "was_price":          { "type": ["number", "null"] },
    "was_price_label":    { "type": ["string", "null"], "description": "texte exact à côté du prix barré, ex. 'Prix le plus bas des 30 derniers jours', 'UVP', 'Prix conseillé'" },
    "was_price_kind":     { "type": "string", "enum": ["previous_price", "lowest_30d_declared", "rrp", "unknown", "none"] },
    "claimed_discount_pct": { "type": ["number", "null"] },
    "currency":           { "type": "string" },
    "has_variants":       { "type": "boolean" }
  },
  "required": ["current_price", "currency", "was_price_kind"]
}
```

`lowest_30d_declared` sert pour les marchands qui affichent déjà « prix le plus bas des 30 derniers jours : X € » : **on vérifie leur déclaration**, ce qui est l'angle le plus fort face aux apps Shopify.

### 4.3 Règles de prudence (exécution technique + éthique)

- **Jamais « illégal »** dans l'interface : « Anomalie : la réduction annoncée n'est pas étayée par l'historique observé ». Ajouter « Ceci n'est pas un avis juridique ».
- **Montrer les trous** : une frise avec des jours sans capture est affichée telle quelle.
- **Variantes** (tailles, couleurs) : si `has_variants`, avertir, et ne conclure FAKE que si les prix extraits sont cohérents d'une capture à l'autre.
- **Crédit rendu** (reverse CREEM) si INCONCLUSIVE pour cause de couverture insuffisante. C'est honnête et ça se pitche.
- **Cache** : `(url, jour)` → résultat, pour ne pas repayer Keenable deux fois. Le mode `DEMO_MODE=cached` rejoue des réponses enregistrées.

### 4.4 Mode scan (SELECT)

```sql
SELECT url,
       SEM_EXTRACT(content, 'current sale price, number only', evidence := true) AS price,
       SEM_EXTRACT(content, 'crossed-out previous price, number only') AS was_price
FROM WEB_SEARCH('site:shop.example "black friday"', 'site:shop.example -50%')
WHERE SEM_MATCH(content, 'a single product page showing a price reduction')
LIMIT 20
```

Puis vérification Time Machine sur ces 20 URLs, et tableau de synthèse. **À ne lancer qu'en complément** : SELECT prend de quelques secondes à quelques minutes. En démo, on montre un scan **préparé** (résultat réel, enregistré pendant le hack, daté).

---

## 5. Intégration Keenable (tout ce qu'on utilise)

| Fonction | Endpoint | Rôle dans le produit | Coût |
| --- | --- | --- | --- |
| **Fetch live + schema** | `POST /v1/fetch`, `retrieval.max_age_hours: 0`, `content.schema` | Prix actuel et annonce de réduction, extraction gratuite côté Keenable | ~4 $ / 1 000 pages |
| **Time Machine versions** | `POST /v1/time-machine/versions` (`collapse: "day"`) | Lister les jours où la page a été capturée | **0 $** |
| **Time Machine fetch** | `POST /v1/time-machine/fetch` avec `as_of` | Lire la page telle qu'elle était à chaque date | 4 $ / 1 000 pages (y compris `not_captured`) |
| **SELECT** | MCP `https://select.keenable.ai/mcp` | Mode scan d'un site ou d'une catégorie | 0,10 $ / requête réussie |
| **Monitors** (suivi de page) | API Monitors | Abonnement « veille concurrents » : être alerté quand une page change | **[en déploiement, peut renvoyer `monitor_option_not_supported`]** |
| **Champ `usage`** | Toutes les réponses avec clé | Afficher le **coût réel** de chaque vérification dans le panneau de marge | — |

Pièges documentés :
- Time Machine est en **Early Access, activé par organisation**. Sans activation, toutes les requêtes renvoient `403 Feature not enabled`. Pour l'activer : écrire à support@keenable.ai avec le `request_id`.
- `as_of` doit être en **RFC 3339 avec fuseau** (`2026-11-12T00:00:00Z`). Les formats `30d` ou date seule renvoient 400.
- Time Machine fetch **ne lit jamais le live**. `not_captured` est un résultat normal **et facturé**.
- Limite de **20 req/s** pour Time Machine, comprise dans la limite de l'organisation (10 req/s par défaut selon l'index de la doc **[NON VÉRIFIÉ sur la page rate-limits]**). **Paralléliser par lots de 5 à 8.**
- Le Fetch GET est déprécié : utiliser **POST**. Il n'y a pas de champ `live` ni de `prompt` à la racine : ils sont remplacés par `retrieval.max_age_hours: 0` et `content.prompt` ou `content.schema`.

---

## 6. Intégration CREEM (tout ce qu'on utilise)

| Fonction | Endpoint | Rôle |
| --- | --- | --- |
| **Sandbox pour agents** | `POST https://test-api.creem.io/v1/sandboxes` (sans clé, `User-Agent` explicite obligatoire) | Au premier démarrage, l'app **crée sa propre boutique de test** et récupère `apiKey`, `storeId`, `claimUrl`. C'est le parcours « sans clés ni dashboard » mis en avant par CREEM. |
| **Produits** | `POST /v1/products` | Starter (one-time), Pro (one-time), Veille (récurrent mensuel). Créés par script au démarrage. |
| **Checkout** | `POST /v1/checkouts` avec `metadata: { account_id, pack: "starter" }` | Achat d'un pack, depuis l'UI ou via le `checkout_url` renvoyé dans le 402 de l'API |
| **Webhooks** | `checkout.completed`, `subscription.paid`, `subscription.canceled`, `refund.created` ; signature `creem-signature` HMAC-SHA256 | Créditer après achat, gérer l'abonnement, retirer des crédits après remboursement |
| **Customer Credits (natif)** | `POST /v1/customer-credits/accounts` (`customer_id`, `unit_label: "checks"`) | Un wallet par client |
| | `POST …/accounts/{id}/credit` (`amount` en string, `reference`, `idempotency_key`) | Dans le handler `checkout.completed` : `reference = order_id`, `idempotency_key = "topup_" + checkout_id` |
| | `POST …/accounts/{id}/debit` (`reference = check_id`, `idempotency_key = "debit_" + check_id`) | 1 crédit par vérification. `insufficient_balance` (422) → on renvoie 402 avec un `checkout_url` |
| | `POST …/accounts/{id}/reverse` (`transaction_id`) | Rendre le crédit si INCONCLUSIVE pour cause de couverture |
| | `GET …/accounts/{id}/balance` et `…/entries` | Affichage du solde et de l'historique dans l'UI |
| **Webhooks crédits** | `credits.granted`, `credits.consumed`, `customer_credits.exhausted` **[noms tirés d'un résumé, à vérifier]** | Notification « plus de crédits » dans l'UI et l'API |
| **Usage-based billing / meters** | **[NON VÉRIFIÉ : page non lue]** | Option : envoyer un événement d'usage par vérification pour l'analytics CREEM. Pas indispensable au MVP. |

Points d'attention :
- **L'achat ne crédite pas automatiquement** dans la doc lue : c'est **notre handler `checkout.completed`** qui appelle `credit`. Un réglage « wallet credits » existe dans le dashboard (onglet Delivery), mais son équivalent API n'a pas été confirmé.
- Une **même `idempotency_key` avec un corps différent renvoie 409** : ne jamais réutiliser une clé pour un autre montant.
- Webhooks rejoués jusqu'à 5 fois (30 s, 5 min, 30 min, 6 h) : handler idempotent obligatoire.
- La sandbox n'envoie **ni reçus ni e-mails** tant qu'elle n'est pas revendiquée : c'est normal en démo.
- **Catégorie CREEM** : logiciel / SaaS, sans données personnelles, sans génération de leads. Catégorie acceptée selon la doc « product guidelines » lue par Emile.

---

## 7. Architecture

```
                         ┌─────────────────────────────────────────────┐
 Humain ──> [UI Next.js] │  /check  /scan  /pricing  /account          │
                         └───────────────┬─────────────────────────────┘
 Agent Claude ──> [MCP check_discount] ──┤
 Agent tiers  ──> [POST /api/v1/check] ──┤
                                         ▼
                           [API (Next.js routes ou FastAPI)]
                 ┌───────────────┬──────────┴─────────┬────────────────────┐
                 ▼               ▼                    ▼                    ▼
        [Module CHECK]    [Module EXTRACT]     [Module BILLING]     [Module EVENTS]
        orchestration     LLM sur captures     CREEM sandbox,       stream SSE des
        Keenable Fetch,   regex + Claude,      produits, checkout,  étapes vers l'UI
        TM versions/fetch validation schéma    credits, webhooks
                 │               │                    │
                 └───────────────┴─────────┬──────────┘
                                           ▼
                     [SQLite] checks, evidence, cache Keenable, customers ↔ credit accounts,
                              webhook_events (dédoublonnage), api_keys
```

### 7.1 Modèle de données (minimum)

- `customers(id, email, creem_customer_id, credit_account_id, api_key_hash)`
- `checks(id, customer_id, url, country, status, verdict, claimed_json, reference_json, real_discount_pct, evidence_quality_json, keenable_cost_usd, llm_cost_usd, created_at)`
- `evidence(id, check_id, acquired_at, price, was_price, currency, excerpt, status)`
- `keenable_cache(key, response_json, created_at)` avec `key = endpoint + url + as_of`
- `webhook_events(event_id PRIMARY KEY, type, processed_at)`

### 7.2 Découpage pour 3 personnes (modules indépendants)

| Module | Contenu | Contrat d'interface (à figer à 09:30) |
| --- | --- | --- |
| **M1 — Check engine** | Fetch live + schema, TM versions, sélection des captures, TM fetch parallèle, cache, `DEMO_MODE` | `runCheck(url, country, onStep) → CheckResult` (types partagés dans `/shared/types.ts`) |
| **M2 — Extraction + verdict** | Regex de pré-filtrage, appel LLM, validation, estimation de t0, fenêtre de 30 jours, règles de décision, tests unitaires sur des fixtures | `extractPrice(markdown) → PricePoint` ; `decide(claimed, points[]) → Verdict` |
| **M3 — Billing + UI + API agents** | Sandbox CREEM, produits, checkout, webhooks, wallet, debit/reverse, page verdict (frise), panneau de marge, endpoint `/api/v1/check`, serveur MCP | `chargeCheck(customerId, checkId)`, `refundCheck(…)`, `getBalance(…)`, webhooks |

M2 est **testable sans réseau** (fixtures de markdown capturées), ce qui permet d'avancer avant que Time Machine soit accessible.

---

## 8. Économie unitaire (à afficher en direct dans la démo)

Coût Keenable d'une vérification, hors allocation gratuite de 100 000 requêtes par mois :

| Poste | Quantité | Coût |
| --- | --- | --- |
| Fetch live + schema | 1 page | ~0,004 $ |
| TM versions | 1 appel | 0 $ |
| TM fetch | ≤ 10 pages | ≤ 0,04 $ |
| LLM extraction (petit modèle, contenu pré-filtré) | ≤ 10 extractions | **à mesurer**, objectif < 0,03 $ |
| **Total visé** | | **< 0,08 $ par vérification** |

Revenu par vérification :
- **Starter** : 9 € pour 20 vérifications. Frais CREEM 3,9 % + 0,40 $ ≈ 0,75 €, reste ≈ 8,25 €, soit **≈ 0,41 € par vérification**.
- **Pro** : 49 € pour 200 vérifications, ≈ **0,23 € net par vérification**.
- Marge brute visée : **> 70 %** même sur le pack Pro.
- Un scan SELECT de 20 URLs ≈ 0,10 $ + 20 vérifications ≈ 1,7 $ de coût, vendu 20 crédits.

**Panneau de marge dans l'UI** : pour chaque vérification, `usage.total` de Keenable + coût LLM (tokens × tarif) comparés au prix du crédit. C'est la preuve visible de la « logique business ».

---

## 9. Démo (90 s) et vidéo (2 min)

### 9.1 Parcours de démo

| Temps | Écran | Ce qu'on dit |
| --- | --- | --- |
| 0–10 s | Page produit réelle : « ~~199 €~~ 99 € — Black Friday −50 % » | « En mars, l'UE a contrôlé 314 sites : un sur trois affichait de fausses réductions. Le Black Friday, c'était il y a six jours. » |
| 10–35 s | Coller l'URL. Log en direct : page lue, **14 captures trouvées**, lecture de 8 captures, frise qui se dessine | « Keenable Time Machine nous montre la page telle qu'elle était chaque jour du mois dernier. » |
| 35–50 s | **Verdict FAKE** : « déjà à 99 € le 12 novembre », clic sur le point de la frise pour afficher la capture datée | « −50 % annoncé, 0 % réel selon la règle européenne des 30 jours. Chaque point est une preuve datée. » |
| 50–65 s | Un **agent Claude** appelle l'outil MCP `check_discount` sur une autre promo, reçoit un **402**, suit le `checkout_url` CREEM (carte 4111…), webhook reçu, crédits ajoutés, l'appel repasse | « Les agents de shopping aussi peuvent vérifier avant de recommander. Ils paient en crédits CREEM. » |
| 65–80 s | Panneau de marge : coût 0,06 $ contre prix 0,41 € par vérification. Wallet CREEM débité. | « 85 % de marge brute. Packs prépayés, abonnement de veille. » |
| 80–90 s | Clients : marchands (veille concurrents), marketplaces, associations | « Was-Price : la preuve qu'une promo est vraie. » |

### 9.2 Ce qui doit être préparé et figé

- **3 promos réelles** déjà vérifiées pendant le hack (une FAKE, une INFLATED, une GENUINE), avec leurs réponses Keenable **enregistrées** pour `DEMO_MODE=cached`.
- Le parcours CREEM complet testé 5 fois, idéalement avec un client dont le wallet est à 0 crédit au début.
- **Choisir des exemples respectueux** : de préférence de grands sites, verdict formulé comme « anomalie », sans moquerie. Ne pas exposer un petit marchand nommément dans la vidéo publique : flouter ou choisir un cas déjà médiatisé.

### 9.3 Vidéo YouTube (2 min)

Même parcours, plus 20 s d'architecture (schéma Keenable → verdict → CREEM) et 10 s de crédits / fin. Accroche dans les 3 premières secondes (voir [viral_X_Reddit.md](viral_X_Reddit.md)).

---

## 10. Pitch (1:30) et questions jury

**Pitch** : accroche (contrôle UE, 1 sur 3) → démo (verdict FAKE + agent qui paie) → business (packs, veille, marge) → « pourquoi nous / suite » (marketplaces, autorités, et le train !).

| Question probable | Réponse |
| --- | --- |
| Pourquoi Keenable et pas Google ou Exa ? | Il faut l'**état passé de la page**, capturé par un tiers et daté. C'est Time Machine. Google ne donne pas l'historique d'une URL, et la Wayback Machine ne couvre pas les pages produit de façon fiable ni par API de recherche structurée. Plus SELECT pour scanner un site entier. |
| Pourquoi CREEM ? | Wallets de crédits natifs (débit idempotent, reverse si non concluant), checkout pour humains **et** agents (402 → `checkout_url`), sandbox créée par l'app elle-même, MoR qui gère la TVA européenne de nos clients. |
| Et si Keenable n'a pas capturé la page ? | Verdict **INCONCLUSIVE** et **crédit rendu**. On ne devine jamais. L'abonnement de veille crée ensuite notre propre historique via les Monitors. |
| Risque juridique de diffamation ? | On publie des **constats datés et sourcés**, pas des accusations. Pas d'avis juridique. Le client décide de l'usage. |
| Qu'est-ce qui empêche Shopify ou les apps Omnibus de le faire ? | Elles auditent la boutique **de leur client**, avec sa propre base. Nous auditons **de l'extérieur**, n'importe quel site, avec une preuve tierce. Ce n'est pas le même acheteur. |
| Marché ? | Contrôle UE annuel, obligation des marketplaces, concurrence déloyale en Allemagne, saisonnalité forte (Black Friday, soldes de janvier et d'été, Prime Day). |
| Fraude sur les crédits ? | Clé API par client, idempotence CREEM, plafond de vérifications par minute, débit avant exécution, reverse si échec. |

---

## 11. Planning du 3 décembre (3 personnes)

| Créneau | M1 Check engine | M2 Extraction + verdict | M3 Billing + UI + API | Jalon / critère d'arrêt |
| --- | --- | --- | --- | --- |
| **09:30–10:00** | **Test Time Machine** sur 10 vraies promos Black Friday (versions + 1 fetch) | Écrire `types.ts`, schémas, fixtures | Sandbox CREEM, produits, checkout de test | **GO / NO-GO à 10:00** (voir §12) |
| 10:00–10:30 | Fetch live + schema, cache | Pré-filtrage regex + extraction LLM sur fixtures | Webhook `checkout.completed` → credit | Une vérification brute de bout en bout en CLI |
| 10:30–11:30 | Sélection des captures, parallélisation, gestion des erreurs | Estimation de t0, règles de décision, tests | **Workshop CREEM (10:30)** puis debit/reverse, solde | Verdict correct sur 1 vraie promo |
| 11:30–13:00 | **Workshop Keenable (11:30)**, `onStep` SSE | Cas limites (variantes, RRP, `lowest_30d_declared`) | Page verdict + frise | Parcours UI complet, même laid |
| 13:00–15:00 | Mode scan SELECT (bonus), `DEMO_MODE=cached` | Évaluation sur 10 promos (tableau de résultats) | API `/api/v1/check`, 402 → `checkout_url`, serveur MCP, panneau de marge | Version démontrable complète |
| **15:00** | **Gel des fonctionnalités** | | | |
| 15:00–16:30 | Enregistrement des 3 cas de démo | README, Credits, schéma | Vidéo YouTube | Vidéo en ligne |
| 16:30–18:00 | Répétitions du pitch, soumission, vérification des liens | | | **Soumis avant 18:00** |

---

## 12. Risques et critères d'arrêt

| Risque | Probabilité | Test | Plan B |
| --- | --- | --- | --- |
| **Time Machine non activé** sur notre clé | Moyenne | `POST /v1/time-machine/versions` renvoie `403 Feature not enabled` | **Ce soir** : tester avec la clé qu'Emile a localisée. Si 403, écrire **tout de suite** à support@keenable.ai avec le `request_id`, et demander au workshop. |
| **Pages produit peu capturées** (moins de 3 captures sur 30 jours) | **Moyenne à forte** | Sur 10 promos de grands sites EU, au moins 3 ont ≥ 5 captures en novembre | Cibler les **grands sites** (mieux crawlés). Sinon **basculer sur ToS Drift** (même moteur, pages de conditions bien capturées). Décision à 10:00. |
| Captures sans prix lisible (JS, paywall, `no_content`) | Moyenne | Statut `no_content`, prix non extrait | Exclure ces sites, préférer ceux avec prix dans le HTML. |
| Extraction de prix ambiguë (variantes, plusieurs prix) | Moyenne | Fixtures de M2 | `INCONCLUSIVE` + avertissement, jamais FAKE dans le doute. |
| Wallets de crédits CREEM indisponibles en sandbox | Faible à moyenne | Créer un compte de crédits avec la clé sandbox à 09:30 | Repli : solde tenu dans notre SQLite, crédité par `checkout.completed` (ancien plan de context.md). |
| SELECT trop lent pour la démo | Forte | Mesure à 13:00 | Scan pré-calculé et daté, montré comme tel. |
| Jury : « c'est juste un wrapper » | Moyenne | — | Montrer la **règle des 30 jours** et t0 (logique propre), l'API agents, le reverse de crédits, le panneau de marge. |

**Critère GO à 10:00** : Time Machine actif **et** au moins 3 vraies promos avec ≥ 5 captures exploitables dans la fenêtre. Sinon → ToS Drift (voir le message du 2 décembre), en gardant 80 % du code (M1 et M3 identiques, M2 change de règle).

---

## 13. À faire ce soir (2 décembre)

1. **Tester Time Machine** avec la clé Keenable disponible :
   ```bash
   curl -s https://api.keenable.ai/v1/time-machine/versions \
     -H "X-API-Key: $KEENABLE_API_KEY" -H "Content-Type: application/json" \
     -d '{"url":"https://<grand-site-eu>/<page-produit-black-friday>","from":"2026-10-15T00:00:00Z","collapse":"day"}'
   ```
   - `403 Feature not enabled` → e-mail à support@keenable.ai avec le `request_id`, ce soir.
   - 200 → noter le nombre de versions pour 5 à 10 URLs. **C'est le meilleur prédicteur de réussite du projet.**
2. **Lister 10 à 15 URLs candidates** de promos Black Friday 2026 sur de grands sites européens (électronique, mode, maison), en DE, FR, NL. Les garder dans un fichier local, **pas dans le repo du hack** (règle : pas de travail préalable).
3. Préparer les **questions aux workshops** (§14).

> Remarque règles : tester l'accès à une API et préparer des questions n'est pas du code de projet. Aucun code de Was-Price ne doit être écrit avant 09:30.

---

## 14. Questions pour les workshops

**Keenable (11:30)** :
1. Time Machine est-il activé pour les participants ? Sinon, peut-on l'activer pendant la journée ?
2. Quelle est la fréquence de capture typique des pages produit e-commerce ? Les captures sont-elles plus fréquentes pour les grands domaines ?
3. Le suivi de page des Monitors est-il disponible pour nos clés ?
4. Peut-on obtenir `content.schema` sur Time Machine fetch (pas documenté aujourd'hui) ?
5. Quelle limite de débit réelle pour nos clés pendant le hack ?

**CREEM (10:30)** :
1. Les wallets Customer Credits sont-ils disponibles avec une clé de sandbox ?
2. Peut-on configurer par API un produit qui crédite automatiquement un wallet à l'achat (équivalent du réglage « Delivery → wallet credits ») ?
3. L'API usage-based billing (meters, événements) est-elle utile pour un modèle à packs prépayés, ou le debit explicite suffit-il ?
4. Le marketplace « Sell to AI Agents » est-il ouvert aux équipes du hackathon (mode de livraison `seller_access`) ?
5. Comment les juges vérifient-ils l'intégration (dashboard, logs, démo) ?

---

## Sources

- Règle et contrôle UE : [Commission européenne, 26 mars 2026](https://commission.europa.eu/news-and-media/news/eu-check-reveals-misleading-sales-practices-online-2026-03-26_en?prefLang=it), [CCPC](https://www.ccpc.ie/news-and-media/news/article/2026/03/26/investigation-by-ec--ccpc-and-european-consumer-authorities-finds-1-in-3-traders-incorrectly-display-discounts-online-during-black-friday-sales), [Pinsent Masons](https://www.pinsentmasons.com/out-law/news/online-retailers-offered-incorrect-discounts-black-friday-sales), [Lewis Silkin](https://www.lewissilkin.com/insights/2026/03/30/potentially-misleading-black-friday-discounts-flagged-in-eu-sweep-what-should-uk-businesses-know), [SCL](https://www.scl.org/european-commission-and-consumer-authority-investigate-black-friday-discounts/)
- Concurrence : [Omnibus Price Compliance (Shopify)](https://apps.shopify.com/omnibus-price-compliance), [Amasty Omnibus](https://amasty.com/omnibus-price-tracker-for-magento-2.html), [comparatif Craftberry](https://craftberry.co/articles/best-omnibus-apps-shopify), [Omnibus Price Guard](https://www.omnibusguard.com/changelog)
- Keenable : [Time Machine](https://docs.keenable.ai/api-reference/time-machine), [Fetch POST](https://docs.keenable.ai/api-reference/fetch-post.md), [SELECT](https://docs.keenable.ai/select), [Monitors](https://docs.keenable.ai/products/monitors), [Pricing](https://docs.keenable.ai/pricing)
- CREEM : [Customer Credits](https://docs.creem.io/features/customer-credits/introduction), [Recettes crédits](https://docs.creem.io/guides/customer-credits-recipes.md), [Sandbox pour agents](https://docs.creem.io/ai/for-agents/sandbox.md), [Webhooks](https://docs.creem.io/code/webhooks.md), [Product guidelines](https://docs.creem.io/merchant-of-record/account-reviews/account-reviews), [Pricing](https://www.creem.io/pricing)
- Base juridique (citée de mémoire, à relire avant le pitch) : directive 98/6/CE art. 6 bis (modifiée par la directive (UE) 2019/2161) ; CJUE, 26 septembre 2024, Aldi Süd, C-330/23.
