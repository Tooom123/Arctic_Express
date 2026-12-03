# The project — Creemable.ai (working name)

> **Team decision (all 3 of us)**: we build Creemable.ai. ZERO × PROSPECTOR is dropped (old version in git history, commit `2aebf6d`).
> This file **describes the project**. The technical spec is in [ARCHITECTURE.md](ARCHITECTURE.md). Open questions: [QUESTIONS.md](QUESTIONS.md).

## 1. In one sentence

**Creemable.ai measures whether your research agent finds the right places to spot a trend before everyone else, on the web exactly as it was, against a ground truth of dated early signals from past trends that exploded or faded, and shows what to fix to find them earlier.**

Stage pitch:

> "Funds, VCs and brands now use AI research agents to spot trends early. But nobody can tell whether their agent looks in the right places. Did it find the Reddit thread, the GitHub repo, the niche blog where the signal was born, or only the news article three months too late? Creemable.ai replays the past with Keenable's Time Machine, scores your agent against hundreds of dated early signals of real trends, successes and flops, and shows the fixes that make it find them earlier. And because models remember the future, every source must be proven to exist on that day: the score is honest."

## 2. The problem

- Funds, VCs, brands and media deploy **research agents to spot emerging trends**. The whole value is in being **early**, and being early means **looking in the right places**: forums, Hacker News, Reddit, GitHub, niche blogs, papers, long before the mainstream press.
- **Nobody can measure it today.** There is no ground truth of where past trends first appeared, so an agent's research quality is judged by gut feeling.
- **Testing on the past is broken in two ways**: today's web already contains the answer, and the model **remembers the future** (measured: DeepSeek V4.1 Flash knew 13 of 19 events that happened after the simulated date, `data/demo/memory-probe.json`). An agent can "find" a trend it simply remembers.
- And when the agent misses the signal, **nobody says what to change**.

## 2a. What we built: a backtesting environment for research agents

Creemable.ai is an **environment** in the reinforcement-learning sense, built for research agents:
- **State**: the web exactly as it was on day D (Keenable Time Machine) and a simulated clock.
- **Actions**: search, open a page, submit an answer or a decision with its sources.
- **Reward**: computed automatically against ground truth (60+ past trends, 1,000+ dated early places; market prices for the markets benchmarks).
- **Episodes**: recorded, replayable bit for bit, and run in parallel in isolated boat VMs.
- **Protection against reward hacking**: the web is locked to day D and every cited source is checked against capture dates, so an agent cannot score by remembering the future (the number-one failure of agent environments).

What we claim, and what we do not: today funds use it to **evaluate and tune** their agents (manual fixes and the autopilot). We have **not** trained an agent with RL; the same environment is RL-ready, which opens a second market: **AI labs that buy environments to train agents**.

Stage line: "Creemable.ai is a backtesting environment for research agents: a time-locked web, an automatic reward against ground truth, and protection against reward hacking. Today funds use it to evaluate and tune their agents; tomorrow AI labs can use it to train them."

## 2b. What makes Creemable.ai different

1. **A ground truth of right places**: for each past trend, the dated pages and communities that carried the signal before it went mainstream, mined from the Keenable archive, judged and checked ([BENCHMARK-SOURCES.md](BENCHMARK-SOURCES.md)). Exploded **and** faded trends, so the benchmark is not survivorship-biased. It grows with every run.
2. **A time-locked sandbox**: the agent only sees the web of day D; every source it cites is checked against capture dates (0 false accusations on 58 honest labeled cases, and on every flag of 94 real runs after the fix).
3. **A score that says what to fix**: which right places the agent reached (seen, opened, cited), how many days ahead of the mainstream, and the diagnosis (never searched the right community, saw it but did not open it, read it and ignored it).
4. **An improvement loop you can measure**: fixes a fund would make (search niche communities, date the queries, open results, follow links from early pages), judged on held-out trends, with error bars.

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
| **AI labs** | The same environment to train and evaluate research agents (RL-ready) | Environment licenses, bulk runs |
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

- Others (FutureSearch, Parallel Lookback, Perplexity Time Machine, funds' in-house tools) provide **the web of the past**, or forecasting leaderboards scored on final answers.
- We score **the research process itself**: did the agent find the places where the signal was born, and how early? Against a **ground truth nobody else has**: dated early-signal places of past trends, successes and flops.
- The time lock and the proof checker make that score **honest** even though models remember the future.
- The diagnosis turns the score into **fixes**, and the improvement loop proves they work on trends never used to design them.

## 9. The demo (round 1: 1:30 pitch and demo, then 1:30 of Q&A)

| Time | Screen | Message |
| --- | --- | --- |
| 0-15 s | A real trend of 2024 and its ground truth: the dated early places (forum, GitHub, Reddit…) weeks before it went mainstream | "Here is where the signal was born. Would your agent have found it?" |
| 15-35 s | Our research agent sent back to day D: live searches on the web as it was (Keenable), places reached light up, missed ones stay grey, lead time in days | "It found the news. It missed the forum where it started." |
| 35-60 s | Diagnosis → fund-style fixes → v1, v2, v3: source score per version with error bars, on held-out trends | "Three fixes later, it finds the signal N days earlier." (N measured) |
| 60-75 s | The guardrail: models remember the future (DeepSeek: 13 of 19 future events); a red-team agent gets every citation stamped "FROM THE FUTURE" | "That's why the past must be locked. Our score can't be gamed." |
| 75-90 s | The agent pays per run with CREEM credits (402 → checkout → credits) | "Keenable is the past. CREEM is the money. Your agent gets better." |

Every number is **measured, never invented** (run ids in `data/demo/`). Fallback: `DEMO_MODE=cached` replays recorded runs offline.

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
