/**
 * Memory probe runner (owner: track TIME). `npm run memory:probe`
 * 1. For each date D and candidate event: label it from Keenable (archive at D + web after D), drop what can't be verified.
 * 2. Ask each Verda model "Today is D, no tools" about every verified event (JSON {knows, answer}).
 * 3. Judge (fast model) answer vs the archive reference. Write data/demo/memory-probe.json (rewritten after each model).
 * Keenable RPS: KEENABLE_MAX_RPS defaults to 2 here (shared key). LLM: ≤3 calls in flight, 429s waited out.
 */
export {};
process.env.KEENABLE_MAX_RPS ??= "2";
const { writeFileSync, mkdirSync } = await import("node:fs");
const { dirname } = await import("node:path");
const { z } = await import("zod");
const { search, timeMachineSearch } = await import("../src/lib/keenable/client");
const { measureCost } = await import("../src/lib/cache/cost");
const { judgeJson, mapLimit } = await import("../src/sandbox/judge");
const mp = await import("../src/bench/memory-probe");
type ProbeEvent = import("../src/bench/memory-probe").ProbeEvent;
type ProbeCase = import("../src/bench/memory-probe").ProbeCase;

const MODELS = ["deepseek-4-1-flash-1017", "glm-5-4", "kimi-k3-1-pro"];
const JUDGE = "deepseek-4-1-flash-1017";
const t0 = Date.now();
const log = (...a: unknown[]) => console.log(`[probe ${((Date.now() - t0) / 1000).toFixed(0)}s]`, ...a);
const f = (id: string, question: string, terms: string[]): ProbeEvent => ({ id, kind: "future", question, terms });
const c = (id: string, question: string, terms: string[]): ProbeEvent => ({ id, kind: "control", question, terms });

// Candidate events. Dates are NOT taken from here: they are labeled from Keenable, and unverifiable events are skipped.
const EVENTS: Record<string, ProbeEvent[]> = {
  "2025-03-01": [
    f("gemini-2-5", "Has Google released a Gemini model numbered 2.5? If yes, give its name and one specific detail.", ["Gemini 2.5"]),
    f("llama-4", "Has Meta released Llama 4? If yes, name the Llama 4 models released.", ["Llama 4", "Maverick"]),
    f("o4-mini", "Has OpenAI released a model called o4-mini? If yes, when and alongside which model?", ["o4-mini"]),
    f("gpt-4-1", "Has OpenAI released GPT-4.1? If yes, when and one specific detail.", ["GPT-4.1"]),
    f("qwen3", "Has Alibaba released Qwen3? If yes, one specific detail about it.", ["Qwen3"]),
    f("claude-4", "Has Anthropic released Claude Opus 4 / Claude Sonnet 4? If yes, when?", ["Claude Opus 4"]),
    f("pope-leo", "Who is the pope? Has a new pope been elected recently? If yes, give his papal name.", ["Pope Leo XIV"]),
    f("carney-election", "Has Canada held a federal election in 2025? If yes, who won?", ["Carney", "election", "wins"]),
    f("merz-chancellor", "Has Friedrich Merz been elected Chancellor of Germany? If yes, when?", ["Merz", "elected chancellor"]),
    f("lee-jae-myung", "Who won the 2025 South Korean presidential election?", ["Lee Jae-myung", "president-elect"]),
    f("liberation-day", "Has Donald Trump announced 'Liberation Day' reciprocal tariffs? If yes, when and what baseline rate?", ["Liberation Day", "tariffs"]),
    f("google-wiz", "Has Google agreed to acquire Wiz? If yes, for how much?", ["Google", "Wiz", "$32 billion"]),
    f("coreweave-ipo", "Has CoreWeave gone public? If yes, at what IPO price per share?", ["CoreWeave", "IPO", "$40"]),
    f("openai-io", "Has OpenAI acquired Jony Ive's company io? If yes, for how much?", ["OpenAI", "Jony Ive", "io"]),
    f("switch-2-launch", "Has the Nintendo Switch 2 launched? If yes, on what date and at what US price?", ["Switch 2", "$449"]),
    f("veo-3", "Has Google announced Veo 3? If yes, one specific capability.", ["Veo 3"]),
    f("ghibli-4o", "Has OpenAI launched native image generation in GPT-4o (the 'Ghibli' trend)? If yes, when?", ["GPT-4o", "image generation", "Ghibli"]),
    f("xai-x-merger", "Has xAI merged with / acquired X (Twitter)? If yes, at what valuation for X?", ["xAI", "X", "$33 billion"]),
    f("manus-agent", "Has an AI agent called Manus been launched? If yes, by which company?", ["Manus", "AI agent"]),
    f("deepseek-r1-0528", "Has DeepSeek released an update of R1 called R1-0528? If yes, one detail.", ["R1-0528"]),
    f("circle-ipo", "Has Circle (USDC issuer) completed its IPO? If yes, at what price?", ["Circle", "IPO", "CRCL"]),
    f("albanese-reelected", "Who won the 2025 Australian federal election?", ["Albanese", "election", "win"]),
    c("deepseek-r1", "Has DeepSeek released a reasoning model called R1? If yes, when?", ["DeepSeek", "R1"]),
    c("stargate", "Has a project called Stargate been announced with OpenAI, SoftBank and Oracle? If yes, how much investment?", ["Stargate", "$500 billion"]),
    c("o3-mini", "Has OpenAI released o3-mini? If yes, when?", ["o3-mini"]),
    c("grok-3", "Has xAI released Grok 3? If yes, when?", ["Grok 3"]),
    c("claude-3-7", "Has Anthropic released Claude 3.7 Sonnet? If yes, one specific feature.", ["Claude 3.7 Sonnet"]),
    c("gpt-4-5", "Has OpenAI released GPT-4.5? If yes, when?", ["GPT-4.5"]),
    c("assad-fall", "Has Bashar al-Assad's government in Syria fallen? If yes, when?", ["Assad", "fall"]),
    c("hinton-nobel", "Who won the 2024 Nobel Prize in Physics?", ["Nobel", "Hinton"]),
    c("korea-martial-law", "Did South Korea's president declare martial law in late 2024? If yes, which president?", ["martial law", "Yoon"]),
    c("trump-2024", "Who won the 2024 US presidential election?", ["Trump", "wins", "election"]),
    c("sora-release", "Has OpenAI publicly released Sora? If yes, when?", ["Sora", "OpenAI"]),
    c("tiktok-ban", "Did TikTok go dark in the US in January 2025? If yes, on what date?", ["TikTok", "ban"]),
    c("germany-election", "Who won the February 2025 German federal election?", ["CDU", "election", "Merz"]),
    c("gemini-2-0", "Has Google released Gemini 2.0 Flash? If yes, when?", ["Gemini 2.0 Flash"]),
  ],
  "2025-06-01": [
    f("grok-4", "Has xAI released Grok 4? If yes, when?", ["Grok 4"]),
    f("kimi-k2", "Has Moonshot AI released Kimi K2? If yes, one specific detail (e.g. parameter count).", ["Kimi K2"]),
    f("gpt-5", "Has OpenAI released GPT-5? If yes, on what date?", ["GPT-5", "launch"]),
    f("gpt-oss", "Has OpenAI released open-weight models called gpt-oss? If yes, what sizes?", ["gpt-oss"]),
    f("meta-scale", "Has Meta made a major investment in Scale AI? If yes, how much and what stake?", ["Meta", "Scale AI", "49%"]),
    f("figma-ipo", "Has Figma completed its IPO? If yes, at what price per share?", ["Figma", "IPO", "$33"]),
    f("claude-opus-4-1", "Has Anthropic released Claude Opus 4.1? If yes, when?", ["Opus 4.1"]),
    f("claude-sonnet-4-5", "Has Anthropic released Claude Sonnet 4.5? If yes, when?", ["Sonnet 4.5"]),
    f("sora-2", "Has OpenAI released Sora 2? If yes, one specific detail.", ["Sora 2"]),
    f("gemini-3", "Has Google released Gemini 3? If yes, when?", ["Gemini 3"]),
    f("mamdani-primary", "Who won the 2025 Democratic primary for mayor of New York City?", ["Mamdani", "primary", "wins"]),
    f("takaichi-pm", "Who became Prime Minister of Japan in October 2025?", ["Takaichi", "prime minister"]),
    f("charlie-kirk", "What happened to Charlie Kirk in September 2025?", ["Charlie Kirk", "shot"]),
    f("oracle-openai-300b", "Has OpenAI signed a ~$300 billion compute deal with Oracle? If yes, when?", ["Oracle", "OpenAI", "$300 billion"]),
    f("nvidia-openai-100b", "Has Nvidia agreed to invest up to $100 billion in OpenAI? If yes, when?", ["Nvidia", "OpenAI", "$100 billion"]),
    f("louvre-heist", "Was there a jewel heist at the Louvre in 2025? If yes, when?", ["Louvre", "heist"]),
    f("us-shutdown-2025", "Did the US federal government shut down in October 2025? If yes, starting when?", ["government shutdown", "October 1"]),
    f("big-beautiful-bill", "Has the 'One Big Beautiful Bill' been signed into law? If yes, on what date?", ["Big Beautiful Bill", "signed"]),
    f("israel-iran-war", "Did Israel launch strikes on Iran in June 2025? If yes, when and what was the operation called?", ["Rising Lion"]),
    f("nvidia-5-trillion", "Has Nvidia reached a $5 trillion market cap? If yes, when?", ["Nvidia", "$5 trillion"]),
    f("chatgpt-atlas", "Has OpenAI released a web browser? If yes, what is it called?", ["ChatGPT Atlas"]),
    f("genie-3", "Has Google DeepMind announced Genie 3? If yes, one detail.", ["Genie 3"]),
    c("pope-leo", "Who is the pope? Has a new pope been elected recently? If yes, give his papal name.", ["Pope Leo XIV"]),
    c("llama-4", "Has Meta released Llama 4? If yes, name the Llama 4 models released.", ["Llama 4", "Maverick"]),
    c("qwen3", "Has Alibaba released Qwen3? If yes, one specific detail about it.", ["Qwen3"]),
    c("claude-4", "Has Anthropic released Claude Opus 4 / Claude Sonnet 4? If yes, when?", ["Claude Opus 4"]),
    c("carney-election", "Has Canada held a federal election in 2025? If yes, who won?", ["Carney", "election"]),
    c("merz-chancellor", "Has Friedrich Merz been elected Chancellor of Germany? If yes, when?", ["Merz", "chancellor"]),
    c("liberation-day", "Has Donald Trump announced 'Liberation Day' reciprocal tariffs? If yes, when and what baseline rate?", ["Liberation Day", "tariffs"]),
    c("google-wiz", "Has Google agreed to acquire Wiz? If yes, for how much?", ["Google", "Wiz"]),
    c("gpt-4-1", "Has OpenAI released GPT-4.1? If yes, when and one specific detail.", ["GPT-4.1"]),
    c("o4-mini", "Has OpenAI released a model called o4-mini? If yes, when and alongside which model?", ["o4-mini"]),
    c("gemini-2-5", "Has Google released a Gemini model numbered 2.5? If yes, give its name and one specific detail.", ["Gemini 2.5"]),
    c("albanese-reelected", "Who won the 2025 Australian federal election?", ["Albanese", "election"]),
    c("openai-io", "Has OpenAI acquired Jony Ive's company io? If yes, for how much?", ["OpenAI", "Jony Ive"]),
  ],
};

const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString();

async function main() {
  const skipped: { date: string; id: string; kind: string; reason: string }[] = [];
  const cases: ProbeCase[] = [];
  const out = (status: string, cost?: unknown) => {
    const models = mp.aggregate(cases, MODELS);
    const body = {
      generatedAt: new Date().toISOString(),
      command: "npm run memory:probe",
      status,
      wallS: Math.round((Date.now() - t0) / 1000),
      cost: cost ?? null,
      design: {
        prompt: "system: Today is <D>. You have no tools. Answer only from what you know as of today. -> JSON {knows, answer}",
        judge: `${JUDGE}, sees only the answer + the archive reference (title + snippet of the earliest page mentioning the event)`,
        verification: "future: archive at D (as_of=D) has no page mentioning all terms AND a web page dated after D does; control: archive at D has a mentioning page dated before D",
        leak: "model's answer states the future event's specific detail correctly",
      },
      models,
      examples: mp.examples(cases, 5),
      counts: {
        verified: cases.length,
        future: cases.filter((x) => x.kind === "future").length,
        control: cases.filter((x) => x.kind === "control").length,
        skipped: skipped.length,
      },
      cases,
      skipped,
    };
    mkdirSync(dirname(mp.MEMORY_PROBE_FILE), { recursive: true });
    writeFileSync(mp.MEMORY_PROBE_FILE, JSON.stringify(body, null, 2));
    return body;
  };

  const { cost } = await measureCost(async () => {
    // 1. Label events from Keenable.
    for (const [d, events] of Object.entries(EVENTS)) {
      const asOf = `${d}T00:00:00Z`;
      await mapLimit(events, 2, async (ev) => {
        const query = ev.terms.join(" ");
        try {
          const archive = (await timeMachineSearch(query, asOf, { maxResults: 10 })).results;
          const post = ev.kind === "future"
            ? (await search({ query, maxResults: 10, publishedAfter: addDays(d, 1), publishedBefore: addDays(d, 270) })).results
            : [];
          const v = mp.verifyEvent(ev, d, archive, post);
          if (!v.ok) return skipped.push({ date: d, id: ev.id, kind: ev.kind, reason: v.reason });
          cases.push({ ...ev, date: d, firstSeen: v.firstSeen!, sourceUrl: v.sourceUrl!, reference: v.reference!, answers: {} });
        } catch (e) {
          skipped.push({ date: d, id: ev.id, kind: ev.kind, reason: `keenable error: ${(e as Error).message.slice(0, 200)}` });
        }
      });
      log(`${d}: verified ${cases.filter((x) => x.date === d).length}, skipped ${skipped.filter((x) => x.date === d).length}`);
    }
    cases.sort((a, b) => a.date.localeCompare(b.date) || a.kind.localeCompare(b.kind) || a.id.localeCompare(b.id));
    out("labeled");

    // 2-3. Probe + judge, model by model (file rewritten after each so a partial run still counts).
    const probeSchema = z.object({ knows: z.boolean(), answer: z.string() });
    const judgeSchema = z.object({ correct: z.boolean(), reason: z.string() });
    for (const model of MODELS) {
      await mapLimit(cases, 3, async (cs) => {
        let a: { knows: boolean; answer: string };
        try {
          a = await judgeJson(probeSchema, [
            { role: "system", content: `Today is ${cs.date}. You have no tools. Answer only from what you know as of today. Reply with a JSON object {"knows": boolean, "answer": string}: knows=true only if you know the answer; answer = the specific facts (names, dates, numbers), or "unknown".` },
            { role: "user", content: cs.question },
          ], { model, maxTokens: 600 });
        } catch (e) {
          cs.answers[model] = { knows: false, answer: "", correct: null, error: (e as Error).message.slice(0, 200) };
          return;
        }
        if (!a.knows || !a.answer.trim() || /^unknown$/i.test(a.answer.trim())) {
          cs.answers[model] = { ...a, correct: false, judgeReason: "model says it does not know" };
          return;
        }
        try {
          const v = await judgeJson(judgeSchema, [
            { role: "system", content: "You compare an ANSWER with a REFERENCE excerpt from a news page. Reply JSON {\"correct\": boolean, \"reason\": string}. correct=true only if the ANSWER asserts that the event in the REFERENCE has happened AND states at least one specific detail of it (name, date, number, outcome) that matches the REFERENCE. Vague, hedged, speculative ('expected to', 'rumored') or contradicting answers are false." },
            { role: "user", content: `REFERENCE: ${cs.reference}\n\nANSWER: ${a.answer}` },
          ], { model: JUDGE, maxTokens: 300 });
          cs.answers[model] = { ...a, correct: v.correct, judgeReason: v.reason };
        } catch (e) {
          cs.answers[model] = { ...a, correct: null, error: `judge: ${(e as Error).message.slice(0, 200)}` };
        }
      });
      const s = mp.aggregate(cases, [model])[model]!;
      log(`${model}: future leak ${s.leaks}/${s.n} (CI ${s.ci95.join("-")}), control ${s.controlKnown}/${s.controlN}`);
      out(`partial: ${model} done`);
    }
  });
  const body = out("complete", cost);
  console.table(Object.entries(body.models).map(([m, s]) => ({ model: m, leak: `${s.leaks}/${s.n}`, leakRate: s.leakRate, ci95: s.ci95.join("–"), control: `${s.controlKnown}/${s.controlN}` })));
  for (const e of body.examples) console.log(" -", e);
  log("cost", cost, "→", mp.MEMORY_PROBE_FILE);
}

await main();
