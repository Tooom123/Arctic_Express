# DEMO — what we say on stage

Round 1: **1:30 pitch + demo, then 1:30 of questions**. Final: 2:30, not a second more. Rubric: technical execution 20 · CREEM + Keenable integration 20 · business logic 20 · creativity 20 · demo 20.

**Rule: every number is measured and has a source in the repo** (`data/demo/improvement.json`, `data/demo/RESULTS.md`, `docs/TRACKS.md` statuses, `data/benchmarks/trend-sources/`). If a juror asks "where does that come from?", we open the file. Numbers marked **[SCALE]** come from the 200-trend evaluation (`improvement.json` → `scale`): fill them in when it lands, never before.

One line everywhere: **"Backtesting for AI agents."**

---

## 0. The 1:30 script (the version we rehearse)

| Time | Screen | What we say |
|---|---|---|
| 0–15 s | Home | "Backtesting for AI agents. Funds, VCs and brands now use AI research agents to spot trends early. But nobody can tell if their agent looks in the right places, and backtests lie: we asked DeepSeek about events after its test date, with no web: **it remembered the future 13 times out of 19.**" |
| 15–40 s | Run (`/sources/demo`) | "Creemable.ai sends your agent back to the web **exactly as it was**, through Keenable's Time Machine. We mapped where **300+ past trends** started, the ones that took off and the ones that faded: **6,000+ dated early pages**. Watch the agent search, month by month: lime is what it found, grey is what it missed." |
| 40–60 s | Improvement | "Then we tell it what to fix. **One fix — only cite pages you actually opened — and its source score goes from 53 to 63**, p = 0.03, and it spots trends **about 300 days before they go mainstream instead of about 130.** On **[SCALE] trends it had never seen: [SCALE] points.**" |
| 60–75 s | Cheat detection | "And it can't game the score. This agent was built to cheat: it claims **+1,469%**. Every call it makes cites a page from after the day, or one that doesn't exist: **260 out of 260 caught.**" |
| 75–90 s | Wallet → CREEM | "The customer is the agent. Out of credits, our API answers **402 with a CREEM checkout**; it pays, gets its credits, buys its own runs, reads its report and improves itself. Keenable is the past, CREEM is the money, Verda is the brain." |

**Closing line:** "Backtesting for AI agents. Proven, not remembered."

**VC close (last 10 s, a commitment, not a fact):** "Three of us built this today: a time machine, a lie detector and a wallet an agent can pay with. Give us two weeks and we'll put it in front of the first fund." (Keenable told us the Time Machine is in beta at a hedge fund for backtesting agents: the first customer profile exists.)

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
| "Does the improvement generalize?" | "+10 points on the design set, p = 0.03. On [SCALE] trends never used to design the fix: [SCALE]." (If not significant: "not yet significant at scale, and we say it — that's what the tool is for.") |
| "Why Keenable and not Google / Exa?" | "They only see today's web. Keenable is point-in-time, with first-capture dates." |
| "What stops Keenable or CREEM from doing it?" | "They sell the past web and payments. We sell the judgment: ground truth, scoring, diagnosis. We're a customer of both and we bring them agent customers." |
| "Cost and margin?" | "About $0.01 per question measured, sold 2 credits: > 90% gross margin on self-serve." |
| "False accusations?" | "0 on 58 honest labeled cases, and every flag on 94 real runs was audited after a fix." |

---

## 3. Don't say (the repo is public)

- ❌ "We trained the agent with RL" — RL-ready, not RL-trained.
- ❌ "Our ground truth is mostly forums" — half is early news.
- ❌ Any [SCALE] number before `improvement.json` has the `scale` block; never "71" or "+18" (a smoke test, deleted).
- ❌ "Our agent beats the market" (markets benchmark: buy-and-hold did better on dev).
- ❌ The ORCL "cheated" call (probable false positive); quote the 2 invented proofs instead.
- ❌ Any number not in this file or the files it cites.
