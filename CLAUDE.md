# CLAUDE.md — Arctic Express (HINDSIGHT, working name)

Read before any task: [docs/IDEA.md](docs/IDEA.md) (the product), [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) (spec: modules, contracts, algorithms, API, schedule), then [docs/context/context.md](docs/context/context.md) (CREEM API reference §7.1, Keenable §7.2). ZERO × PROSPECTOR is dropped: do not take inspiration from it. `docs/context/` is the earlier research (in French), for reference only.

## Rules
- Deadline **18:00 EET** on December 3. Feature freeze at 15:00. A working demo beats features.
- Everything in the repo is written in **English** (code, comments, docs, commits).
- **Public** repo: no secrets committed. Every variable read by the code goes through `src/lib/config.ts` AND is added to `.env.example` in the same commit.
- `src/contracts/types.ts` is frozen: adding optional fields is OK; renaming or removing needs all 3 to agree.
- Everyone stays in their module (M1 `sandbox` + `lib/keenable` + `lib/cache` + `lib/llm` + `agents/demo` + `bench/diagnose` + `bench/recommend`; M2 harness `bench/catalog` + `bench/orchestrator` + `bench/score` + `data/benchmarks`; M3 `app` + `mcp` + `billing` + `lib/creem` + `agents/autopilot`; M4 `exec` + `infra/boat` + Verda arena, after the 13:30 milestone). Emile owns M2 + M4. No cross-module edits without telling the owner.
- CREEM in **test mode** only. Webhooks: HMAC of the raw body, idempotent, fast 200. A purchase does not credit the wallet: our handler does.
- Keenable: only through `src/lib/keenable` (cache, cost, DEMO_MODE). Fetch via POST. `as_of` in RFC 3339 with timezone. Never expose the live web to an agent under test.
- Every tool call and decision of the agent under test is streamed to the UI (SSE).
- LLM through **Verda Inference** (`src/lib/llm`). Anthropic is an emergency fallback only, with team agreement.
- No made-up demo numbers: every amount shown comes from a recorded run.
- The boat layer stays behind `EXECUTOR=local|boat`: `local` must always work.
- Small, clear commits. Every library or API used → README Credits section.
