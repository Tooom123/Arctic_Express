# CREEM — reusable UI for Creemable.ai

> Survey of creem.io, creem.io/pricing, docs.creem.io (Next.js SDK, customer portal, test mode, Convex, storefronts, checkout link) and the site's CSS. CREEM's design system is **inspiration** and integration only: our tool keeps **its own identity** and never poses as a CREEM product.

## 1. Visual identity (tokens read from creem.io's CSS)

| Token | Value | Use at CREEM |
| --- | --- | --- |
| `--background` (light) | `--color-gray-200` = `oklch(96.9% .006 59.7)` | Warm off-white background |
| `--background` (dark) | `--color-charcoal-900` = `oklch(25.5% .002 247.9)` | Dark background (footer, dark sections) |
| `--foreground` | `--color-gray-900` = `oklch(20.2% .005 67.5)` / white in dark | Text |
| `--foreground-soft` | `#181614b3` (light) / `#ffffffb8` (dark) | Secondary text |
| `--primary` | `--color-violet-300` = `oklch(84.8% .082 295.5)` | Main color (lavender) |
| `--primary-text` / `--primary-edge` | violet-600 `oklch(56% .135 294)` / violet-500 | Primary text and borders |
| `--accent` | `--color-peach-300` = `oklch(85.8% .088 52.7)` | Peach accent |
| `--accent-text` / `--accent-edge` | peach-600 `oklch(56.5% .095 51)` / peach-500 | Accent text and borders |
| Status | green-400 `oklch(75% .12 148)`, red-400 `oklch(72% .115 13.5)`, amber-400 `oklch(80% .13 85)`, blue-400 `oklch(72% .11 255)` | Status pills |
| `--radius` | `.5rem` | Standard radius |

- **Fonts**: headings in **Gasoek One** (`--font-display`, very bold and expressive), body in the system font (`ui-sans-serif, system-ui`), code in `ui-monospace`.
- **Style**: Tailwind v4 (`oklch` colors), light warm backgrounds, pastel tones (lavender, peach), hand-drawn "scribble" accents (`hero-scribble.svg`), line icons, fake windows with three dots, terminal.
- **Logos** (on the site, no usage rules or press kit found): `https://www.creem.io/new-branding/Logo/SVG/creem%20logo_black_full.svg`, `…/creem%20logo_white_full.svg`, `…/creem%20logo%20icon_black.svg`. Only for a "Payments by CREEM" mention / credits, never as our logo.

## 2. CREEM UI we can plug in directly

| Building block | How | Customization | Limits |
| --- | --- | --- | --- |
| **Hosted checkout** (`POST /v1/checkouts` → `checkout_url`) | Redirect, or link `https://creem.io/payment/prod_xxx` | `?theme=dark\|light`, `?discount_code=`, `?metadata[key]=` | Branding = the store's (logo, colors). No documented overlay/iframe |
| **`@creem_io/nextjs`** | Routes `Checkout({ apiKey, testMode: true, defaultSuccessUrl })`, `Portal(...)`, `Webhook({ webhookSecret, onGrantAccess, ... })`; components `<CreemCheckout productId=…>` and `<CreemPortal customerId=…>` | Props: `units`, `discountCode`, `customer`, `successUrl`, `metadata`, `referenceId` | `CreemCheckout` is a plain link to the route; protect the portal with a session |
| **Customer portal** (`POST /v1/customers/billing` → `customer_portal_link`) | "Manage my subscription" link | Store logo and color (Settings → Branding) | Redirect only |
| **Storefront** `https://creem.io/store/<name>` | Hosted store, enabled in Settings → Storefronts | 512×512 logo, banner, theme, colors | No embeddable widget |
| **`@creem_io/convex` widgets** (React/Svelte: `Subscription.Grid`, `Credits.Root`, `BillingGate`, `BillingHistory`…) | Ready to use | `unstyled`, slots | **Requires Convex**: outside our stack, ignore |
| **"Powered by CREEM" badge** | Not found | — | Write a text mention ourselves |

**For the demo**: a QR code to a `checkout_url` (with `?theme=dark` on a dark page), and the test card `4111 1111 1111 1111` (any future date, any CVC). Other cards: `4507 9900 0000 0028` (declined), `…0010` (insufficient funds), `…0044` (wrong CVC).

## 3. Site patterns to reuse in Creemable.ai

- **Line-by-line price breakdown** (pricing page: "You sell $100.00 / 3.9% −$3.90 / Fixed −$0.40 / After Creem fees $95.70") → our **cost panel**: credits charged, Keenable cost, LLM cost, CREEM fees, margin.
- **Big number + stat blocks** ("3.9% + 40¢", "Monthly fees $0") → the agent's **wallet balance** in large type, with credits spent per run in small blocks.
- **Fake terminal** (three dots, `➜` prompt, green ✓ line) → the **tool-call log** scrolling during a live run.
- **Checkout mock-up** (product, price, subtotal, VAT, total) → the "Buy credits" card on the 402 screen.
- **Status pills** ("Active", "Past due") + "Recent activity" list → run statuses (reserved, running, done, failed) and wallet transactions.
- **Hero**: one strong sentence + two buttons → "Backtest your agent on the web as it was." + [Run a benchmark] [Watch the autopilot].

Sources: https://www.creem.io · https://www.creem.io/pricing · https://docs.creem.io/code/sdks/nextjs.md · https://docs.creem.io/features/customer-portal.md · https://docs.creem.io/getting-started/test-mode.md · https://docs.creem.io/features/storefronts.md · https://docs.creem.io/features/checkout/checkout-link.md · https://docs.creem.io/code/sdks/convex/integration.md
Not read yet: checkout-api.md (possible embed options), integrations/framer.md, custom-domains.md.
