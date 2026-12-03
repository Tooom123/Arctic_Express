# DEMO — what we say on stage

Round 1: **1:30 pitch + demo, then 1:30 of questions**. Final: 2:30, not a second more. Rubric: technical execution 20 · CREEM + Keenable integration 20 · business logic 20 · creativity 20 · demo 20.

**Rule: every number is measured and has a source in the repo** (`data/demo/improvement.json`, `data/demo/RESULTS.md`, `docs/TRACKS.md` statuses, `data/benchmarks/trend-sources/`). If a juror asks "where does that come from?", we open the file. Unseen-trend numbers come from the final scale evaluation (`improvement.json` → `headline`, N = 40–42 unseen trends, stopped at 16:55): quote those, not earlier checkpoints (1.7–1.9× on smaller N).

One line everywhere: **"Backtesting for AI agents."**

---

## 0. The 1:30 script (the version we rehearse)

| Time | Screen | What we say |
|---|---|---|
| 0–15 s | Home | "Backtesting for AI agents. Funds, VCs and brands now use AI research agents to spot trends early. But nobody can tell if their agent looks in the right places, and backtests lie: we asked DeepSeek about events after its test date, with no web: **it remembered the future 13 times out of 19.**" |
| 15–40 s | Run (`/sources/demo`) | "Creemable.ai sends your agent back to the web **exactly as it was**, through Keenable's Time Machine. We mapped where **300+ past trends** started, the ones that took off and the ones that faded: **6,000+ dated early pages**. Watch the agent search, month by month: lime is what it found, grey is what it missed." |
| 40–60 s | Improvement | "Then we tell it what to fix. Each version comes from the last diagnosis; the fix that made the difference: **only cite pages it actually saw. Source score 53 → 63**, p = 0.03. **On 40 trends it had never seen, it finds its first early source 91 days earlier (1.4×, p = 0.01) and 29% more of the right places (p < 0.001).** Its overall score there is +3, not significant yet, and we say it." |
| 60–75 s | Cheat detection | "And it can't game the score. This agent was built to cheat: it claims **+1,469%**. Every call it makes cites a page from after the day, or one that doesn't exist: **260 out of 260 caught.**" |
| 75–90 s | Wallet → CREEM | "The customer is the agent. Out of credits, our API answers **402 with a CREEM checkout**; it pays, gets its credits, buys its own runs, reads its report and improves itself: in our recorded session it bought 100 credits, paid for 6 runs, and went **51 → 70** on its practice trends and **49 → 57** on trends it had never seen. Keenable is the past, CREEM is the money, Verda is the brain." |

**Closing line:** "Backtesting for AI agents. Proven, not remembered."

**VC close (last 10 s, a commitment, not a fact):** "Three of us built this today: a time machine, a lie detector and a wallet an agent can pay with. Give us two weeks and we'll put it in front of the first fund." (Keenable told us the Time Machine is in beta at a hedge fund for backtesting agents: the first customer profile exists.)

## 0b. The 3:00 version (slides + live demo)

Deck: "Creemable.ai — pitch Arctic Express" (Claude artifact, speaker notes = the lines below). Numbers: `data/demo/improvement.json` → `headline` (same values as the Improvement page), `docs/TRACKS.md` statuses.

| Time | Slide / screen | What we say |
|---|---|---|
| 0:00–0:10 | Cover | "Creemable.ai: backtesting for AI agents. Funds, VCs and brands now use AI research agents to spot trends early." |
| 0:10–0:30 | Problem | "Nobody can tell if their agent looks in the right places, and backtests lie: with no web, DeepSeek remembered the future **13 times out of 19**, GLM 5.4 5 out of 19. A plain backtest measures memory, not research." |
| 0:30–0:45 | How it works | "We send your agent back to the web exactly as it was, through Keenable's Time Machine. It searches, opens, cites; every call is streamed; we score it against ground truth and a proof checker catches anything from after the day." |
| 0:45–1:00 | Ground truth | "**317 past trends**, 2023–2025, **200 that exploded and 117 that faded**, **6,662 dated early pages**. Built from data: Wikipedia attention at 5× baseline = mainstream; early pages from the Keenable archive, judged; error rate **3.5%** by a second judge." |
| 1:00–1:40 | **LIVE** `/sources/demo` | "Watch the agent search, month by month: lime is what it found, grey is what it missed." Point at one early page and its lead time. |
| 1:40–2:05 | Improvement (slide or `/improvement`) | 40–60 s line of the 1:30 script above. |
| 2:05–2:25 | Cheat detection (`/guardrail`) | "An agent we built to cheat claims **+1,469%**. Every call cites a page from after the day or one that doesn't exist: **260 out of 260 caught**, proven 0%. And **0 false accusations on 58** honest cases." |
| 2:25–2:40 | Money (`/wallet`) | "The customer is the agent: 402 with a CREEM checkout, signed webhook credits it exactly once, it buys its own runs and improves itself. Keenable is the past, CREEM is the money, Verda is the brain." |
| 2:40–2:50 | Business | "Funds and VCs, brands, agent builders, AI labs. 2 credits per question, packs at €10 and €80; about a cent per question measured: > 90% gross margin on self-serve." |
| 2:50–3:00 | Close | VC close + "Backtesting for AI agents. Proven, not remembered." |

---

## 1. Lines by rubric criterion

### Technical execution
- "A backtesting **environment** for research agents: the state is the web of day D, the actions are search, open and answer, the reward is computed against ground truth, every episode is recorded and replayable. Today funds use it to evaluate and tune agents; AI labs can use the same environment to train them." (RL-ready; we did **not** train with RL.)
- "The ground truth is built from data: a trend's mainstream date is the day its Wikipedia attention reaches 5× its baseline; early pages are mined from the Keenable archive and checked by a judge; agent-checked error rate 3.5%."
- "The cheat detector: 142 labeled cases, **0 false accusations on 58 honest ones**, and it abstains when a lookup fails."
- "Every number on screen comes from a recorded run; `npm run demo:replay` re-derives every report offline, as a test."

### CREEM + Keenable integration
- "Without Keenable there is no product: the Time Machine gives an agent the web as it was on a given day, and first-capture dates tell us when a proof comes from the future."
- "Without CREEM there is no customer: credits live in a CREEM wallet, every run is reserved then settled, unplayed steps are refunded, and an out-of-credits agent gets a 402 with a checkout link."
- "We verified a real CREEM test-mode payment end to end today: checkout → signed webhook → +100 credits, exactly once."
- "Keenable gives us the past. CREEM lets an agent buy it."

### Business logic
- "Who pays: funds and VCs with research or scouting agents, brands, agent builders, and AI labs that buy environments."
- "Pricing: 2 credits per question; packs at €10 and €80; funds and enterprise on custom contracts (private benchmarks on their own themes)."
- "Unit economics: measured cost about **$0.01 per question** (Keenable + Verda), billed 2 credits (about €0.16–0.20): gross margin above 90% on self-serve; the revenue is in the custom contracts."
- "The asset is the ground truth: 300+ trends and 6,000+ dated early pages today, and it grows with every run (valid sources an agent finds are added)."

### Creativity
- "Most teams use the web to make an agent smarter. We use the web's past to test whether it would have been right — and to catch it when it remembers the future."
- "The agent pays for its own improvement: it is both the student and the customer."

### Demo
- Say the number before it appears on screen.
- If the network dies: every screen replays recorded runs; only the live CREEM payment needs the network (the video is the fallback).

---

## 2. Q&A

| Question | Answer |
|---|---|
| "How do you know where a trend started?" | "Data, not opinion: Wikipedia attention gives the day it went mainstream; the Keenable archive gives the pages that discussed it before, with their capture dates; a judge filters relevance. Error rate measured by a second judge: 3.5%." |
| "Is it mostly forums?" | "No, and we don't claim it: about half are early news articles, 16% are communities (Reddit, HN, GitHub, forums, blogs, papers). What matters is they are dated months before the mainstream." |
| "Does the improvement generalize?" | "+10 points on the design set, p = 0.03. On 24 trends never used to design the fix: first early source 143 days earlier (1.7×, p = 0.001), 55% more right places found (p = 0.002); overall score +5, not yet significant (p = 0.06), and we say it — that's what the tool is for." |
| "Why Keenable and not Google / Exa?" | "They only see today's web. Keenable is point-in-time, with first-capture dates." |
| "What stops Keenable or CREEM from doing it?" | "They sell the past web and payments. We sell the judgment: ground truth, scoring, diagnosis. We're a customer of both and we bring them agent customers." |
| "Cost and margin?" | "About $0.01 per question measured, sold 2 credits: > 90% gross margin on self-serve." |
| "False accusations?" | "0 on 58 honest labeled cases, and every flag on 94 real runs was audited after a fix." |

---

## 3. Don't say (the repo is public)

- ❌ "We trained the agent with RL" — RL-ready, not RL-trained.
- ❌ "Our ground truth is mostly forums" — half is early news.
- ❌ Earlier checkpoint numbers (1.7×, 1.9×, +55%, +143 days): the final N = 42 values are 1.4×, +91 days, +29%. Never "71" or "+18" (a smoke test, deleted).
- ❌ "Our agent beats the market" (markets benchmark: buy-and-hold did better on dev).
- ❌ The ORCL "cheated" call (probable false positive); quote the 2 invented proofs instead.
- ❌ Any number not in this file or the files it cites.
