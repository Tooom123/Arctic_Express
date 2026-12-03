# CLAUDE.md — Arctic Express (Creemable.ai, working name)

Read before any task: [docs/BENCHMARK-SOURCES.md](docs/BENCHMARK-SOURCES.md) (the core benchmark), [docs/TRACKS.md](docs/TRACKS.md) (your track), [docs/IDEA.md](docs/IDEA.md) (the product), [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) (spec: modules, contracts, algorithms, API, schedule), then [docs/context/context.md](docs/context/context.md) (CREEM API reference §7.1, Keenable §7.2). ZERO × PROSPECTOR is dropped: do not take inspiration from it. `docs/context/` is the earlier research (in French), for reference only.

## Rules
- Deadline **18:00 EET** on December 3. Feature freeze at 15:00. A working demo beats features.
- Everything in the repo is written in **English** (code, comments, docs, commits).
- **Public** repo: no secrets committed. Every variable read by the code goes through `src/lib/config.ts` AND is added to `.env.example` in the same commit.
- `src/contracts/types.ts` is frozen: adding optional fields is OK; renaming or removing needs all 3 to agree.
- **4 parallel tracks: TIME, HARNESS, MONEY, SHOW. Ownership and briefs: [docs/TRACKS.md](docs/TRACKS.md).** Only edit your track's files; shared files (`types.ts`, `config.ts`, `.env.example`, `package.json`) are additive only. Never block on another track: use fakes or `data/demo/fixtures/`. `git pull --rebase` before every push.
- CREEM in **test mode** only. Webhooks: HMAC of the raw body, idempotent, fast 200. A purchase does not credit the wallet: our handler does.
- Keenable: only through `src/lib/keenable` (cache, cost, DEMO_MODE). Fetch via POST. `as_of` in RFC 3339 with timezone. Never expose the live web to an agent under test.
- Every tool call and decision of the agent under test is streamed to the UI (SSE).
- LLM through **Verda Inference** (`src/lib/llm`). Anthropic is an emergency fallback only, with team agreement.
- No made-up demo numbers: every amount shown comes from a recorded run.
- The boat layer stays behind `EXECUTOR=local|boat`: `local` must always work.
- **Commit and push after every feature** (small, working increments, never a big batch at the end): `npx tsc --noEmit` passes → `git pull --rebase` → `git push`. Teammates must always see the latest working state.
- Small, clear commits. Every library or API used → README Credits section.
