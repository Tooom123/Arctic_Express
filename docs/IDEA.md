# The project — HINDSIGHT (working name)

> **Team decision (all 3 of us)**: we build HINDSIGHT. ZERO × PROSPECTOR is dropped (old version in git history, commit `2aebf6d`).
> This file **describes the project**. The technical spec is in [ARCHITECTURE.md](ARCHITECTURE.md). Open questions: [QUESTIONS.md](QUESTIONS.md).

> **Update — the core benchmark changed.** HINDSIGHT's headline benchmark now measures whether a research agent **finds the right places to spot a trend early** (ground truth: ~1,000 dated early-signal places of past trends, successes and flops). Cheating detection becomes the guardrail that makes the score trustworthy. Details: [BENCHMARK-SOURCES.md](BENCHMARK-SOURCES.md).

## 1. In one sentence

**HINDSIGHT is a training ground for prediction agents: the agent goes back in time with only the web of each day, gets back its money curve, its cheating and what to change, then it can relaunch and improve itself on its own, paying for its own benchmark runs.**

Stage pitch:

> "Everyone is building AI agents that read the web and make calls: on markets, on startups, on prediction markets. Before trusting one, you backtest it. But the model remembers the future, so the backtest lies. HINDSIGHT sends your agent back in time with the web exactly as it was, catches every call made without dated proof, and tells it what to change. Then the agent does the rest by itself: it buys its own benchmark runs, reads its report, rewrites its own prompt, and gets better on data it has never seen."

## 2. The problem

- Traders, funds, VCs, prediction-market players, developers: everyone is building **agents that read the web and make decisions**. Keenable confirmed it to us: Time Machine is in beta at a hedge fund, precisely to backtest agents.
- An LLM agent backtest **lies in two ways**:
  1. the agent searches **today's** web, so it reads how the story ends;
  2. the model **remembers the future**, because it was trained after the tested period.
- Even when the score is right, **nobody says what to change**. And improving an agent by hand, version after version, takes days.

## 3. How it works

### 3.1 The trip back in time

- You pick a **benchmark** (§4), which sets a period, a universe and a scoring method.
- For each simulated day D, the agent can **only use our tools** (MCP or HTTP):
  - `search` and `fetch`: the web **as it was on day D** (Keenable Time Machine);
  - `now`: returns D, never the real date;
  - `submit_decision`: its decision, **with its proofs** (URL + quote).
- **Known limit**: we only score what goes through our tools. A decision without a valid proof counts as coming from the model's memory.

### 3.2 The report

| Item | What it shows |
| --- | --- |
| **Two money curves** (time series) | **Raw** curve: every decision. **Proven** curve: only decisions with a valid proof. The gap is what the agent owes to memory and cheating. |
| **Score** | Out of 100, same formula for every agent on a benchmark |
| **Looked into the future** | Attempts to access information captured after D, blocked by the sandbox |
| **Cheated** | Decisions that cite something born after D (first Keenable capture after D), or with no page from before D to back them |
| **Invented** | Hallucinated proofs: URL not in the index at D, or a page that does not say what is claimed |
| **Cost** | Keenable and LLM calls, credits consumed |

### 3.3 The diagnosis: what to change

We see every search, every page read and every decision. Each losing decision is put in a category, and each category gives a fix:

| Diagnosis | What to change |
| --- | --- |
| **Memory, not evidence**: proof missing or invalid | Make proof mandatory, change the prompt or the model |
| **Never searched**: the right page existed before D, no query could find it | Add sources or queries |
| **Seen but not opened**: the page was in its results | Rework how results are ranked |
| **Read and ignored**: page read, opposite decision | Rework the reasoning |
| **Right idea, wrong time**: the signal existed earlier | Adjust trigger thresholds |

Plus:
- hit rate by source ("Reddit: 35%, official filings: 70%");
- calibration ("90% sure, right 60% of the time");
- **3 recommendations ranked by estimated impact**.

### 3.4 Self-improvement: the agent launches and tunes itself

This is the part the CREEM team liked most. The agent no longer waits for a human to read its report:

1. It **browses the catalog** of benchmarks and picks one (`list_benchmarks`).
2. It **buys its run** with CREEM credits (`start_run`). Out of credits, it gets a 402, and its auto-refill or its owner takes over.
3. It **reads its report** (`get_report`) and its recommendations.
4. It **edits its own configuration** (`update_config`):
   - its system prompt;
   - its sources;
   - its thresholds;
   - the proof rule.

   Each version is recorded.
5. It **relaunches** on the same past (`replay`, fast thanks to the cache), and repeats while it keeps improving and its budget allows. In the ambitious version, it **forks into several boat VMs**: each copy tries a different recommendation on the same past, in parallel, and the best branch wins.
6. At the end, **a single pass on the hidden period** tells whether the improvement is real. Only that result is shown.

Guardrails, enforced in code, outside the LLM:
- **spend cap** per agent and per day;
- the **hidden period is never visible** to the agent;
- **every attempt is counted** and penalizes the final score (against overfitting to the past);
- the agent only edits **declared parameters**: never executed code;
- optional **human approval** before a version goes to production.

**Why it matters for CREEM**: an agent that **spends money to improve itself**, pay per use, with no human in the loop. Agent-to-agent payment in its purest form.

## 4. Several benchmarks, one catalog

One engine, several training grounds. Each benchmark has its data, its period, its scoring method and **its price**. Each one is a CREEM product.

| Benchmark | For whom | Question asked to the agent | What is measured | Range |
| --- | --- | --- | --- | --- |
| **Markets Pro** | Hedge funds, traders | Buy, sell or stay out on listed assets tied to trends | Money (raw / proven curves), over a long period | Expensive |
| **Mini** | Developers, CI | The same on 5 assets and 1 month | Quick score, result in minutes | Small price or free trial |
| **Prediction Markets** | Prediction-market players and teams, forecasting researchers | Probability on yes/no questions resolved since (launches, elections, tech events) | Brier score, and simulated gain at the prices of the time if available | Medium |
| **Startups** | VCs, scouts | Will this startup raise, be acquired or shut down within 12 months? | Hit rate on known outcomes, **successes and failures** | Medium to expensive |
| **Trends** | Brands, media, VCs | Will this term or product blow up? | Contagion curve measured by Keenable (capture dates) | Small to medium |

Others can follow (crypto, macro, etc.). Our **case base, successes and failures**, grows with every benchmark: it is our asset. **Customer runs stay private.**

**What we sell**: a tool to evaluate and improve agents, paid in credits. The Prediction Markets benchmark scores the agent's forecasts on questions that are already resolved.

## 5. Who it is for: not only hedge funds

| Audience | How they use it | What they pay |
| --- | --- | --- |
| **Hedge funds, traders** | Markets Pro, improvement reports, certificate for the risk committee | Subscription + premium runs |
| **VCs, scouts** | Startups, Trends | Pay-per-run |
| **Prediction-market teams** | Prediction Markets | Pay-per-run |
| **Agent developers, students, researchers** | Mini, and a **no-code** mode: you write your agent as a prompt and run it on our Verda models | Small price, free trial |
| **The agents themselves** | Self-improvement (§3.4) | Credits, pay per use |

**Optional public leaderboard** per benchmark: an agent can publish its score. It creates visibility and competition between agents. Runs are private by default.

## 6. How we make money (CREEM)

- **Pay-per-use credits**, priced per simulated step and per benchmark. First call without credits: **402 + `checkout_url`**. Auto-refill and a cap per key.
- **Reserve then settle**: we debit the estimate at launch, then refund the difference. **Full refund** if the run fails.
- **Idempotency key** supplied by the agent: never charged twice.
- **Subscriptions** for funds, with N premium runs included.
- **Signed certificate** at the end of each run, machine-readable.
- **The benchmark catalog is declared in code** (one CREEM product per benchmark and range).

Technical reminder: a purchase does not credit the wallet by itself. Our `checkout.completed` handler calls `credit`.

## 7. Why each sponsor is essential

> "Keenable is the past. CREEM is the money. Verda is the brain. boat is the time capsule."

- **Keenable**: the web frozen at a date (Time Machine), capture dates to catch what was born after D, and contagion curves for the Trends benchmark. It is the product they already sell to hedge funds: we turn it into a ready-to-use platform, open to other audiences.
- **CREEM**: an agent that buys its own benchmark runs to improve itself. Credits, metering, refunds, several products and subscriptions.
- **Verda**: our demo agent, the no-code mode, proof checking and diagnosis run on **Verda Inference** (`deepseek-4-1-flash-1017` for volume, `kimi-k3-1-pro` for diagnosis). To be documented, with a summary on their Discord. Bonus: a **model arena**, the same agent on the three Verda models side by side, ranked by how much each one cheats.
- **boat**: **the time capsule**. Each run executes in an isolated VM whose only window to the outside is our sandbox API (the web of day D) and Verda. The agent physically cannot reach today's web. boat's **fork** lets the agent try several fixes in parallel from the same point in the past. It also hosts the app (public URL for CREEM webhooks).

## 8. Our edge

- Others (FutureSearch, Parallel Lookback, Perplexity Time Machine, funds' in-house simulators) provide **the web of the past**.
- We add:
  - **mandatory, verified proof**;
  - **proven return versus raw return**;
  - **a diagnosis that says what to change**;
  - **an agent that improves itself by paying for its own runs**;
  - **several benchmarks, from free to premium**.
- What we do not claim: detecting an **implicit** leak in a single line of reasoning. We bound it with the raw / proven gap.

## 9. The demo (round 1: 1:30 demo + 1:30 pitch, then 1:30 of Q&A)

| Time | Screen | Message |
| --- | --- | --- |
| 0-15 s | Benchmark catalog. Our agent picks **Markets** and pays for its run (402 → purchase → credits). | "The customer is the agent." |
| 15-35 s | Start of the period, simulated clock, live Keenable calls. Raw curve going up, proven curve far below, "FROM THE FUTURE" stamps. | "It cheats: it remembers what happens next." |
| 35-55 s | Diagnosis + recommendations. **The agent forks into 4 boat VMs**, each copy rewrites its own config differently and replays the same past in parallel. Its wallet drops with each branch. | "Nobody helps it. It pays to get better, four ways at once." |
| 55-75 s | Single pass on the hidden period: v1 vs final version | "+X $ on a period it had never seen." |
| 75-90 s | Report, certificate, costs, model arena | "Keenable is the past. CREEM is the money. Verda is the brain. boat is the time capsule." |

X is **measured, never invented**. Fallback: `DEMO_MODE=cached` with runs recorded during the day.

## 10. What we build today

One engine, but not five full benchmarks in one day:
- **for real**:
  - **Markets** (10 assets, 3 months + hidden period) and its **Mini** version;
  - **self-improvement** of our agent;
  - **CREEM** end to end;
- **ambitious layer, after the core works** (switchable, never blocking): runs in isolated **boat** VMs, **parallel forks** for self-improvement, **model arena** on Verda;
- **if time allows**: **Trends**, which only needs Keenable as a data source;
- **in the catalog, shown as next steps**: Prediction Markets and Startups, data still to build;
- **out of scope**:
  - fine-tuning (bonus only);
  - reinforcement learning (the logical next step: the sandbox already is a training environment).

Checkpoints are in [ARCHITECTURE.md §14](ARCHITECTURE.md).

## 11. Risks

| Risk | Mitigation |
| --- | --- |
| Time Machine access lost | **Enabled and tested on our key.** Fallback kept in code: `search` with `acquired_before = D`, titles and snippets only. |
| **Keenable terms of use** (internal use only, no redistribution of raw outputs) | External agents bring **their own Keenable key**; our key only powers our demo agent. Confirm with Keenable. |
| Scope too big | §10: one full benchmark, the others in the catalog; boat layer behind a switch (`EXECUTOR=local` keeps working) |
| boat layer not ready by 15:00 | `EXECUTOR=local` keeps the demo working. boat is already set up: code redeemed (300 VMs at once) and outbound filtering is native, enforced on the host even against root |
| The agent "improves" by fitting the past | Hidden period never visible, attempts counted and penalized |
| Self-improvement gains nothing on the hidden period | Show it honestly: the guardrail worked |
| The raw / proven gap does not capture all cheating | Presented as a bound, not an exact measure |
| Data for Prediction Markets and Startups | Not built today: presented as next steps |

## 12. Estimated score (official rubric)

Honest range **72-84** if self-improvement runs in the demo. Time Machine is enabled, which removes the biggest risk. Strongest: integration (Keenable at the core, CREEM agent-to-agent with an agent that pays for itself) and the creativity of self-improvement. Weakest: execution in the time available.
