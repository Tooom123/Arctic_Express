# Keenable — reusable UI for Creemable.ai

> Survey of keenable.ai, keenable.ai/select, keenable.ai/terms, docs.keenable.ai (search, glossary, SELECT, Time Machine, citations), a public SELECT report and the site's HTML (Framer). Keenable's design is **inspiration** only: our tool keeps **its own identity**.

## ⚠️ Read first: terms of use (keenable.ai/terms, revised October 3, 2026)

- **Logo and name**: registered trademarks, **no license to use them without prior written consent**. No Keenable logo in our UI without their agreement. A text mention "Search by Keenable" in the credits remains reasonable.
- **API outputs**: licensed for "internal use". **Repackaging outputs as an API (JSON, CSV, XML)** or **distributing them as is to third parties** is forbidden. Our sandbox returns search results and pages to agents under test → **external agents bring their own Keenable key** (ARCHITECTURE §4.3); our key only powers our demo agent, proof checks and benchmark building. To confirm with Keenable.
- **Commercial use**: "personal use only" unless authorized. To confirm for a paid product.
- **No attribution requirement** (no mandatory "Powered by" badge). The docs recommend citing the original publisher, not the aggregator.
- SELECT reports carry the notice "Keenable does not review, verify, or endorse its contents": keep it if we reuse a report.

## 1. Visual identity (read from keenable.ai's HTML)

| Color | Hex | Observed use |
| --- | --- | --- |
| Ink | `#2A2A2A` | Text and logo (by far the most frequent) |
| Keenable blue | `#005CFF` | Main accent, logo icon |
| Dark blue | `#0342B3` | The word "Keenable" in report footers |
| Bluish background | `#EFF3FB` / `#F1F3F9` | Section and card backgrounds |
| White | `#FFFFFF` | Background |
| Orange | `#FF7E38` (+ background `#FFF2EB`) | Secondary accent, badges |
| Turquoise | `#72D3D6` | Illustrations / charts |
| Green | `#61CF71` | Illustrations / status |
| Purple | `#B967E6` | Illustrations |
| Cream | `#FFFDF7` | "for free" badge |
| Red | `#E5484D` | Error |

- **Fonts**: body in **Inter**, headings in **Stack Sans Headline**, code and data in **Sometype Mono**.
- **Radii**: 12 px (cards), 24-32 px (large blocks), 8 px (small elements).
- **Style**: Framer site, light background, minimalist, near-black ink and bright blue, colorful illustrations (turquoise, green, purple, orange).

## 2. Keenable UI we can reuse

| Building block | What it is | Use in Creemable.ai | Limits |
| --- | --- | --- | --- |
| **Citations SDK** `to_context()` / `toContext()` + `cited()` | Numbered text block `[n] Title (url) - published <date>`; `cited()` returns the URLs in the same order | Numbered sources under each decision in the report | Text only, rendering is ours; options `max_chars`, `max_snippet_chars`, `include_dates` |
| **Search results** | `title`, `url`, `snippet`, `published_at`, `acquired_at` (`description` is deprecated and always empty) | Page cards in the live tool-call stream | Show the **capture date**, never `published_at` alone |
| **Cards Keenable** (`cards.keenable.ai/w/…`) | Keenable-generated answers (prices, rates…), valid for one day | **Disable** (`disable_cards: true`): an agent under test must see real pages, and today's cards would leak the future | — |
| **Time Machine** | API only, list of versions of a page | Our own **timeline** of the captures behind each proof | Early Access, 403 if not enabled |
| **SELECT HTML reports** | Public page `https://select.keenable.ai/r/<slug>/<id>` with question, summary, sourced table, method | Not needed for the minimal scope | Several minutes to generate |
| Console, search widget, badge | Not found as embeddable elements | — | — |

## 3. Site patterns to reuse in Creemable.ai

- **Every row has its source** (`evidence := true` adds the exact quote) → every decision in the report opens on its proof page and capture date.
- **Numbered citations** `[n]` + "Sources" list → under each decision.
- **Version timeline** (Time Machine) → "seen by Keenable on 2025-02-18" next to each proof, and the "FROM THE FUTURE" stamp when the first capture is after the simulated date.
- **Code tabs** (TS, Python, Go, Rust, curl) → a "For agents" section on our home page (API + MCP).

Sources: https://keenable.ai · https://keenable.ai/select · https://keenable.ai/terms · https://docs.keenable.ai/select.md · https://docs.keenable.ai/guides/ground-answers-with-citations.md · https://docs.keenable.ai/glossary.md · https://docs.keenable.ai/products/search.md · https://docs.keenable.ai/api-reference/time-machine.md · https://select.keenable.ai/r/frontier-ai-researcher-moves-since-2025/JTPBEMWoebfxxOGuWyaqQg
