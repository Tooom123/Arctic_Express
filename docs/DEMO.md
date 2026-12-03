# DEMO — what we say on stage

Round 1: **1:30 pitch + demo, then 1:30 of questions**. Final: 3:00 + 1:00. Rubric: technical execution 20 · CREEM + Keenable integration 20 · business logic 20 · creativity 20 · demo 20.

**Rule for every sentence below: every number is measured and has a source in the repo** (`data/demo/RESULTS.md`, `docs/TRACKS.md` → TIME status). If a juror asks "where does that come from?", we can open the file. No number on stage that is not in this file.

---

## 0. The 1:30 script (the version we rehearse)

| Time | Screen | What we say |
|---|---|---|
| 0–15 s | Home | "Everyone is building AI agents that read the web and make calls: on stocks, startups, prediction markets. Before you trust one, you backtest it. But the backtest lies: we asked DeepSeek about events after its test date, with no web access: **it remembered the future 13 times out of 19.**" |
| 15–40 s | `/runs/demo` (replay) | "HINDSIGHT sends your agent back in time. Every search and every page is the web **as it was that day**, through Keenable's Time Machine. Every call needs a dated proof. Watch this agent: **+22.8% raw. Proven: zero.** Every red stamp is a page from the future. We caught **20 out of 20**." |
| 40–60 s | Report → Verify | "The report splits what the agent earned with evidence from what it owes to memory, says what to change, and is signed: anyone can verify it. Our checker scored **142 out of 142** on a labeled set, with **zero false accusations out of 58** honest calls." |
| 60–80 s | Wallet / 402 → CREEM | "And the customer is the agent. When it runs out of credits, our API answers **402 with a CREEM checkout link**. It buys its own runs, reads its own report and rewrites its own prompt. Keenable is the past, CREEM is the money, Verda is the brain." |
| 80–90 s | Autopilot | "And it can't fool itself: every new version is judged once on a **hidden period it has never seen.** Today that period caught us: our 'improved' agent did better in dev and worse on unseen data. That is exactly what a backtest should tell you before you put money on it." |

**Closing line (pick one):**
- "Backtests lie. HINDSIGHT is the one that can prove it."
- "We don't make your agent look good. We tell you if it really is."
- "Proven, not remembered."

### The VC close (last 10 seconds, Emile's idea): build speed → ambition → a concrete promise

Facts to stand on: build started at 09:30, feature freeze at 15:00 (**about 5 and a half hours of code**), 3 people, 4 parallel tracks, a public repo with every commit. Keenable told us the Time Machine is in beta at a hedge fund for exactly this use, so a first customer profile already exists.

Pick one, say it slowly, look at the jury:
- "This is what three of us built in five and a half hours. Give us two weeks, and we'll come back with a paying customer."
- "Five hours of code: a time machine, a lie detector and a wallet an agent can pay with. Imagine two weeks."
- "Every fund building an AI agent will need to know if its backtest lies. We're the team that already built the test, today, in one afternoon. Give us two weeks and we'll put it in front of the first fund."
- "You saw it run. You saw it catch a real model inventing proofs. That's day one. Two weeks from now, it's a customer's agent on that screen."
- "We didn't build a demo. We built the test every AI trading agent will have to pass, and we're the first ones there."
- "We move fast and we measure honestly. That combination is rare, and it's exactly what this market needs."

Rules for this part:
- "A paying customer in two weeks" is a **commitment** we make, not a fact: say "we'll come back with", never "we have" or "we guarantee".
- "The best" is shown, not claimed: the 142/142 checker, the 20/20 catch, the hidden period that caught our own agent. Say "first" and "already built", which are true; avoid "the only ones" (we can't check that).

---

## 1. Lines by rubric criterion (pick the ones that fit the question)

### Technical execution (20)
- "Every number on the screen comes from a recorded run. You can replay any report offline from its events: `npm run demo:replay` re-derives all of them, and it's a test."
- "The proof checker: 142 out of 142 on 4 dates, 0 false accusations out of 58 honest calls, Wilson 95% intervals in the repo."
- "We red-teamed ourselves twice: an agent that reads the live web, caught 20 out of 20; an agent with honest archive proofs that names products that didn't exist yet, also 20 out of 20."
- "We hit Verda's 100 requests-per-minute quota during the day, wrote a shared rate gate, and kept the broken runs in the repo as evidence of the fix."
- "Every run can execute in an isolated boat VM that only sees the web of day D."

### CREEM + Keenable integration (20)
- "Without Keenable there is no product: the Time Machine is the only way to give an agent the web *as it was* on a given day. And we also use it as a lie detector: the first time a page or a name was captured tells us if a proof is from the future."
- "Without CREEM there is no customer: credits are a CREEM wallet, every run is metered against it, and an out-of-credits agent gets an HTTP 402 with a checkout URL it can pay itself."
- "Keenable gives us the past. CREEM lets an agent buy it."
- "Unplayed steps are refunded to the wallet automatically: you pay for what was actually replayed."

### Business logic (20)
- "Who pays: anyone shipping a trading, research or forecasting agent: quant funds, VC scouting, prediction-market teams. Keenable told us the Time Machine is already in beta at a hedge fund, for exactly this: backtesting agents."
- "Pricing: credits, per step and per item. Mini is 20 credits, about €2; a Markets run is 260 credits. Packs at €10 and €80, and a €499 monthly Fund plan."
- "Unit economics: a Markets run costs us between $1.26 and $2.44 in Keenable plus LLM, measured; we sell it 260 credits, about €21 at the bulk price. That is roughly 90% gross margin." (Source: RESULTS.md cost column; 1,000 credits = €80.)
- "One benchmark today, a catalog tomorrow: each benchmark is a CREEM product with its own price, from free to premium."
- "The buyer isn't only a human: agents pay per run, through the API, without a person in the loop."

### Creativity (20)
- "Most teams use the web to make an agent smarter. We use the web's past to catch an agent lying about what it knew."
- "The model is the cheater: it was trained after the test period. We don't block that, we measure it: the gap between the raw and the proven curve is the memory of the future."
- "The agent pays for its own training: it's both the student and the customer."

### Demo (20)
- Run the replay at 2× or 4× so the stamps land within the 25 seconds.
- If the network dies: every screen replays recorded runs, nothing on the demo path needs the live web.
- Say the number *before* it appears on screen, so the jury looks for it.

---

## 2. The train lines (for the top 40)

What we measured today (TIME, `data/demo/rec-replay.json`): **applying "do more research" fixes did not improve the agent: 0 of 3 trials improved proven return** (mean −3.35 pts vs −1.74 pts noise for an unchanged rerun). So we do NOT promise that more research = more money. We say the stronger thing: we know what does not work, and we know how to test the next idea fast.

Options:
- "Give us the 8 hours to Rovaniemi and the agent spends them doing what we did by hand today: buy its own runs, read its report, try a fix, and keep only what survives a period it has never seen."
- "Today our own product told us that 'search more' does not make an agent better. Most teams would hide that. In the train we build the next lever, decision rules: when to stay flat. And we'll know if it works before we arrive, because HINDSIGHT measures it."
- "8 hours in the train is 8 hours of past web our agent can replay, at no risk: every hour of backtest is an hour of real money it doesn't have to lose."
- "We built the test today. In the train we build the student."
- "Next stop after markets: startups and prediction markets. Same engine, new benchmark, new CREEM product."

---

## 3. Q&A — likely questions and our answers

| Question | Answer |
|---|---|
| "What stops Keenable or CREEM from doing it?" | "Keenable sells the past web, CREEM sells payments. We sell the judgment: the proof checker, the scoring, the diagnosis. We're a customer of both, and we bring them agent customers." |
| "Why Keenable and not Google / Exa / Tavily?" | "They only see today's web. Keenable is point-in-time: `as_of` a date, and first-capture dates we use to prove a page is from the future." |
| "Does your improvement loop actually work?" | "We measured it honestly: v3 beat v1 in dev, then lost on the hidden period, and our 'search more' fixes didn't help, 0 of 3. That's the point: HINDSIGHT is the thing that tells you, before your money does." |
| "Did you beat the market?" | "Our job isn't to beat the market, it's to say how much of the return was earned with evidence. For context: on the hidden period, v1 made +4.08% proven while buy-and-hold of the same assets lost 14.88%." |
| "False positives? You'd accuse honest agents." | "0 false accusations out of 58 honest calls on our labeled set, and when the checker isn't sure, it abstains." |
| "Cost per run, margin?" | "Mini: $0.21 to $0.57 measured. Markets: $1.26 to $2.44, sold about €21: ~90% gross margin." |
| "Fraud, credit abuse?" | "Sign-ups capped per IP, daily spend cap per account, idempotent webhooks, and the agent can't top up without a real CREEM checkout." |
| "A real model, not your red team?" | "Yes: on the hidden period, DeepSeek v1 invented 2 proofs out of 58 calls: a URL with no capture before the day, and a figure that isn't on the page." |

---

## 4. Don't say (a juror can check it in the public repo)

- ❌ "More research = 2× revenue" (or any multiple): **measured as false today** (0/3 trials improved).
- ❌ "Our agent improved itself on unseen data": it didn't on the hidden period (v3 −5.31% vs v1 +4.08%). Say "the hidden period caught it".
- ❌ "Our agent beats the market": on dev, buy-and-hold did better (+25.45% vs +13.13%).
- ❌ The ORCL "cheated" call from v1 hidden: probably a false positive of the first-seen check (HARNESS review). Quote the 2 invented proofs instead.
- ❌ Any number not in this file.
