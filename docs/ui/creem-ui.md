# CREEM — UI réutilisable pour ZERO

> Relevé du 3 décembre 2026 : creem.io, creem.io/pricing, docs.creem.io (Next.js SDK, portail client, test mode, Convex, storefronts, checkout link) et le CSS du site. Le design system de CREEM sert d'**inspiration** et d'intégration : notre outil garde **sa propre identité** et ne se fait pas passer pour un produit CREEM.

## 1. Identité visuelle (tokens lus dans le CSS de creem.io)

| Token | Valeur | Usage chez CREEM |
| --- | --- | --- |
| `--background` (clair) | `--color-gray-200` = `oklch(96.9% .006 59.7)` | Fond blanc cassé, légèrement chaud |
| `--background` (sombre) | `--color-charcoal-900` = `oklch(25.5% .002 247.9)` | Fond sombre (footer, sections dark) |
| `--foreground` | `--color-gray-900` = `oklch(20.2% .005 67.5)` / blanc en dark | Texte |
| `--foreground-soft` | `#181614b3` (clair) / `#ffffffb8` (sombre) | Texte secondaire |
| `--primary` | `--color-violet-300` = `oklch(84.8% .082 295.5)` | Couleur principale (lavande) |
| `--primary-text` / `--primary-edge` | violet-600 `oklch(56% .135 294)` / violet-500 | Texte et bordures primaires |
| `--accent` | `--color-peach-300` = `oklch(85.8% .088 52.7)` | Accent pêche |
| `--accent-text` / `--accent-edge` | peach-600 `oklch(56.5% .095 51)` / peach-500 | Texte et bordures d'accent |
| Statuts | green-400 `oklch(75% .12 148)`, red-400 `oklch(72% .115 13.5)`, amber-400 `oklch(80% .13 85)`, blue-400 `oklch(72% .11 255)` | Pastilles d'état |
| `--radius` | `.5rem` | Arrondi standard |

- **Polices** : titres en **Gasoek One** (`--font-display`, très gras et expressif), texte en police système (`ui-sans-serif, system-ui`), code en `ui-monospace`.
- **Style** : Tailwind v4 (couleurs en `oklch`), fonds clairs et chauds, tons pastel (lavande, pêche), accents « gribouillis » dessinés à la main (`hero-scribble.svg`), icônes au trait, fausses fenêtres avec trois points, terminal.
- **Logos** (sur le site, aucune règle d'usage ni kit presse trouvés) : `https://www.creem.io/new-branding/Logo/SVG/creem%20logo_black_full.svg`, `…/creem%20logo_white_full.svg`, `…/creem%20logo%20icon_black.svg`. À n'utiliser que pour une mention « Payments by CREEM » / crédits, pas comme notre logo.

## 2. UI CREEM qu'on peut brancher directement

| Brique | Comment | Personnalisation | Limites |
| --- | --- | --- | --- |
| **Checkout hébergé** (`POST /v1/checkouts` → `checkout_url`) | Redirection, ou lien `https://creem.io/payment/prod_xxx` | `?theme=dark\|light`, `?discount_code=`, `?metadata[key]=` | Branding = celui de la boutique (logo, couleurs). Pas d'overlay/iframe documenté |
| **`@creem_io/nextjs`** | Routes `Checkout({ apiKey, testMode: true, defaultSuccessUrl })`, `Portal(...)`, `Webhook({ webhookSecret, onGrantAccess, ... })` ; composants `<CreemCheckout productId=…>` et `<CreemPortal customerId=…>` | Props : `units`, `discountCode`, `customer`, `successUrl`, `metadata`, `referenceId` | `CreemCheckout` est un simple lien vers la route ; protéger le portail par session |
| **Portail client** (`POST /v1/customers/billing` → `customer_portal_link`) | Lien « Gérer mon abonnement » | Logo et couleur de la boutique (Settings → Branding) | Redirection uniquement |
| **Storefront** `https://creem.io/store/<nom>` | Boutique hébergée, à activer dans Settings → Storefronts | Logo 512×512, bannière, thème, couleurs | Pas de widget embarquable. **Idée : la boutique de Prospector** |
| **Widgets `@creem_io/convex`** (React/Svelte : `Subscription.Grid`, `Credits.Root`, `BillingGate`, `BillingHistory`…) | Prêts à l'emploi | `unstyled`, slots | **Nécessite Convex** : hors de notre stack, à ignorer |
| **Badge « Powered by CREEM »** | Non trouvé | — | Écrire une mention texte nous-mêmes |

**Pour la démo** : un QR code vers un `checkout_url` (avec `?theme=dark` si la page Prospector est sombre), et la carte test `4111 1111 1111 1111` (n'importe quelle date future et n'importe quel CVC). Autres cartes : `4507 9900 0000 0028` (refusée), `…0010` (fonds insuffisants), `…0044` (CVC incorrect).

## 3. Motifs du site à reprendre pour ZERO

- **Décomposition de prix ligne par ligne** (page pricing : « You sell $100.00 / 3.9% −$3.90 / Fixed −$0.40 / After Creem fees $95.70 ») → notre **panneau de marge** : prix de la trace, coût Keenable, coût LLM, frais CREEM, marge.
- **Grand chiffre + blocs de stats** (« 3.9% + 40¢ », « Monthly fees $0 ») → la **vie de Prospector** en très gros, avec revenus et dépenses en petits blocs.
- **Faux terminal** (trois points, prompt `➜`, ligne verte ✓) → le **log de l'agent** qui défile pendant une trace.
- **Maquette de checkout** (produit, prix, sous-total, TVA, total) → la carte « Acheter ce rapport ».
- **Pastilles d'état** (« Active », « Past due ») + liste « Recent activity » → **journal de Prospector** et états de ses produits (en vente, vendu, gelé).
- **Hero** : une phrase forte + deux boutons → « Every idea has a patient zero. » + [Trace an idea] [Watch Prospector].

Sources : https://www.creem.io · https://www.creem.io/pricing · https://docs.creem.io/code/sdks/nextjs.md · https://docs.creem.io/features/customer-portal.md · https://docs.creem.io/getting-started/test-mode.md · https://docs.creem.io/features/storefronts.md · https://docs.creem.io/features/checkout/checkout-link.md · https://docs.creem.io/code/sdks/convex/integration.md
Pas encore lus : checkout-api.md (options d'embed éventuelles), integrations/framer.md, custom-domains.md.
