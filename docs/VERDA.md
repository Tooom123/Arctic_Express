# Creemable.ai on Verda

> Arctic Express Hackathon 2026 — Verda side challenge. Creemable.ai is a training ground for prediction agents: the agent goes back in time with only the web of each day (Keenable Time Machine), we catch every call made without dated proof, and the agent improves itself by paying for its own benchmark runs (CREEM). **Every LLM call of the product runs on Verda Inference.**

## Products used

| Verda product | Where | Why |
| --- | --- | --- |
| **Verda Inference** (OpenAI-compatible `/v1/chat/completions`) | `src/lib/llm/client.ts` | One client for the whole product: the agent under test, the proof judge, entity extraction, diagnosis queries, recommendations and the memory probe |
| `deepseek-4-1-flash-1017` | demo agent (default), proof judge, first-seen entity extraction, hindsight queries | Fast and cheap ($0.075 / $0.30 per 1M tokens): an agent run is hundreds of tool-calling turns |
| `glm-5-4` | arena contender | Strong tool calling at a middle price ($0.98 / $3.08) |
| `kimi-k3-1-pro` | recommendations (`LLM_MODEL_MAIN`), arena contender | Best reasoning for turning a diagnosis into a config patch ($2 / $10) |

## How we use it

- **Tool calling** is the core: the agent under test gets four tools (`now`, `search`, `fetch`, `submit_decision`) in OpenAI format and runs one conversation per (simulated week × asset), so the 10 assets of a week run in parallel.
- **JSON mode** (`response_format: json_object`) for the proof judge, entity extraction and the recommendations (validated with zod).
- **Exact cost per call** from the returned `usage` × the price table above; every run's report shows its LLM cost next to the Keenable cost.
- **Robustness**: a requests-per-minute gate under the tenant quota, the server's reset hint honored on 429, retries with exponential backoff on 5xx / network errors / timeouts, a per-call timeout, a process-wide concurrency limiter (`LLM_MAX_CONCURRENCY`), tolerant parsing of malformed or inline tool calls. Tested in `src/bench/orchestrator.test.ts` (Verda timeout, malformed tool calls).

## The Verda model arena

The same agent config, on the three Verda models, in parallel, on the same past (the web as it was, week by week). Ranked by **proven return**: the return of the calls backed by a dated proof. The raw − proven gap is what the model owes to its memory of the future.

- API: `POST /api/v1/arena { benchmarkId, configVersion, models }` → one paid run per model, streamed live; `GET /api/v1/arena?runIds=…` → the ranked table.
- CLI: `npm run arena -- --benchmark markets --config v2` → prints the table and writes `data/demo/arena/<timestamp>.{json,md}`.
- Latency check: `npm run llm:check` → `data/demo/llm-check.json` (chat, tool call and JSON-mode latency per model).

### Results

**Live check of the three models** (`npm run llm:check`, `data/demo/llm-check.json`, 2026-12-03 11:41Z): chat, tool calling and JSON mode all work on the three models.

| Model | Chat latency (median of 3) | Tool call latency | JSON mode latency | Cost of the check |
| --- | --- | --- | --- | --- |
| deepseek-4-1-flash-1017 | 487 ms | 289 ms | 242 ms | $0.000084 |
| glm-5-4 | 1,882 ms | 1,855 ms | 1,115 ms | $0.002272 |
| kimi-k3-1-pro | 1,158 ms | 5,001 ms | 1,034 ms | $0.008002 |

**Arena and agent runs**: the ranked arena table and every recorded run are in [`data/demo/RESULTS.md`](../data/demo/RESULTS.md) (generated from the run files, each row with its run id).

### What we learned about Verda Inference (measured)

- **`glm-5-4` and `kimi-k3-1-pro` are reasoning models**: they return `reasoning_content` and count it against `max_tokens`. With `max_tokens: 20` both answered `content: ""`, `finish_reason: "length"`, `reasoning_tokens: 20`. Our client adds 4,096 tokens of headroom for them (`REASONING_MODELS` in `src/lib/llm/client.ts`).
- **Quota: 100 requests and 3M tokens per minute per tenant** (`x-ratelimit-limit-requests`, `x-ratelimit-limit-tokens`, `x-ratelimit-reset-requests`). Beyond it: `429 rate limit exceeded: tenant rpm`. The client keeps a sliding-window gate at 90 requests / minute (`LLM_MAX_RPM`) and pauses every caller for the server's reset hint on a 429. Requests, not tokens, are the binding limit for agents: a markets dev run made 392–579 short calls.
- The `x-maas-admission: payg` header is returned on every call.

## Process (reproduce)

```bash
cp .env.example .env            # VERDA_INFERENCE_API_KEY, KEENABLE_API_KEY
npm install
npm run llm:check               # the 3 Verda models answer: chat, tool calling, JSON mode, latency, cost
npm run bench -- --benchmark mini --config v1          # one run, report in the terminal
npm run arena -- --benchmark markets --config v2       # the arena table
```

Code: [`src/lib/llm/client.ts`](../src/lib/llm/client.ts) (client), [`src/agents/demo/agent.ts`](../src/agents/demo/agent.ts) (tool loop), [`src/bench/arena.ts`](../src/bench/arena.ts) (arena).
