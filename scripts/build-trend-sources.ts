/**
 * Builds the trend-sources ground truth (track HARNESS): where could a research agent have spotted a trend early?
 *   npm run build-trend-sources [-- --only labubu] [-- --rpm 40] [-- --out-dir data/benchmarks/trend-sources/shards/<owner>-<batch>]
 *                               [-- --year 2023] [-- --candidates path/to/candidates.json]
 * --year YYYY labels the trends of that year (default 2024); --candidates reads the topics from a JSON file of the same
 * shape as CANDIDATES below instead of the built-in 2024 list; --out-dir writes a shard instead of the core set.
 *
 * 1. Labels from data, not opinion: for each candidate topic (an English Wikipedia article), daily pageviews from Jul 1 of
 *    the previous year to Dec 31 of --year. Mainstream date M = the first day of the year whose 7-day mean views reach max(5 × baseline, 3,000/day),
 *    baseline = median daily views over [M−90, M−30] (0 when the article did not exist). exploded = such a day exists;
 *    faded = never (its reference date is then its peak of the year, the moment of most buzz). Topics that already qualify
 *    on the first scannable day of the year were mainstream before it and are skipped.
 * 2. Right places: Keenable Time Machine search AS OF M (the web before the mainstream moment) with the topic alone and
 *    with community hints (reddit, hacker news, forum, github, blog). Kept: pages captured before M and within the
 *    365 days before it, deduplicated, typed by domain.
 * 3. Relevance: pages that do not even mention the topic are dropped without an LLM; the rest are judged by Verda Flash
 *    in batches ("is this page about <topic> and does it carry an early signal of its rise?"). Up to 25 relevant pages per
 *    trend, ranked by capture date (earliest first), each with its lead time in days before M.
 * Writes data/benchmarks/trend-sources/{trends.json,places.json} and a 30-place sample for the manual check
 * (sample-check.json). Archive reads are cached forever (the past web does not change); judge calls follow DEMO_MODE.
 */
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { z } from "zod";
import { config } from "../src/lib/config";
import { addDays } from "../src/bench/dates";

// --out-dir: write a shard (e.g. data/benchmarks/trend-sources/shards/<owner>-<batch>) instead of the core set
// --year: the year whose trends are labelled (pageviews from Jul 1 of the previous year to Dec 31 of that year)
// --candidates: a JSON file of candidate topics ([{ id, label, article, domain, tech? }]) instead of the built-in 2024 list
const { values: a } = parseArgs({
  options: { only: { type: "string" }, rpm: { type: "string", default: "40" }, "out-dir": { type: "string" }, year: { type: "string", default: "2024" }, candidates: { type: "string" } },
});
const YEAR = Number(a.year);
Object.assign(config, { LLM_MAX_RPM: Number(a.rpm) });

const DIR = a["out-dir"] ?? "data/benchmarks/trend-sources";
const UA = "hindsight-benchmark-builder/0.1 (Arctic Express hackathon; research use)";

/** Candidate topics of 2024: id, Wikipedia article, label used in queries, domain (for open questions), tech (GitHub/HN relevant). */
export const CANDIDATES: { id: string; article: string; label: string; domain: string; tech?: boolean }[] = [
  // AI and software
  { id: "sora", article: "Sora_(text-to-video_model)", label: "OpenAI Sora", domain: "ai", tech: true },
  { id: "devin", article: "Cognition_AI", label: "Devin AI software engineer", domain: "ai", tech: true },
  { id: "gpt-4o", article: "GPT-4o", label: "GPT-4o", domain: "ai", tech: true },
  { id: "suno", article: "Suno_AI", label: "Suno AI music", domain: "ai", tech: true },
  { id: "udio", article: "Udio", label: "Udio AI music", domain: "ai", tech: true },
  { id: "flux", article: "Flux_(text-to-image_model)", label: "Flux image model Black Forest Labs", domain: "ai", tech: true },
  { id: "notebooklm", article: "NotebookLM", label: "NotebookLM", domain: "ai", tech: true },
  { id: "perplexity", article: "Perplexity_AI", label: "Perplexity AI", domain: "ai", tech: true },
  { id: "cursor", article: "Cursor_(code_editor)", label: "Cursor AI code editor", domain: "ai", tech: true },
  { id: "claude", article: "Claude_(language_model)", label: "Claude AI Anthropic", domain: "ai", tech: true },
  { id: "llama", article: "Llama_(language_model)", label: "Meta Llama 3", domain: "ai", tech: true },
  { id: "mistral", article: "Mistral_AI", label: "Mistral AI", domain: "ai", tech: true },
  { id: "groq", article: "Groq", label: "Groq LPU inference", domain: "ai", tech: true },
  { id: "rabbit-r1", article: "Rabbit_r1", label: "Rabbit R1", domain: "hardware", tech: true },
  { id: "humane-pin", article: "Humane_Inc.", label: "Humane AI Pin", domain: "hardware", tech: true },
  { id: "vision-pro", article: "Apple_Vision_Pro", label: "Apple Vision Pro", domain: "hardware", tech: true },
  { id: "bluesky", article: "Bluesky", label: "Bluesky social", domain: "social", tech: true },
  { id: "threads", article: "Threads_(social_network)", label: "Threads app", domain: "social", tech: true },
  { id: "arc-browser", article: "Arc_(web_browser)", label: "Arc browser", domain: "software", tech: true },
  { id: "zed", article: "Zed_(text_editor)", label: "Zed editor", domain: "software", tech: true },
  { id: "mojo", article: "Mojo_(programming_language)", label: "Mojo programming language", domain: "software", tech: true },
  { id: "htmx", article: "Htmx", label: "htmx", domain: "software", tech: true },
  { id: "worldcoin", article: "Worldcoin", label: "Worldcoin", domain: "crypto", tech: true },
  { id: "farcaster", article: "Farcaster", label: "Farcaster", domain: "crypto", tech: true },
  { id: "hamster-kombat", article: "Hamster_Kombat", label: "Hamster Kombat", domain: "crypto" },
  { id: "notcoin", article: "Notcoin", label: "Notcoin Telegram", domain: "crypto" },
  // games
  { id: "palworld", article: "Palworld", label: "Palworld", domain: "games" },
  { id: "helldivers-2", article: "Helldivers_2", label: "Helldivers 2", domain: "games" },
  { id: "balatro", article: "Balatro", label: "Balatro", domain: "games" },
  { id: "black-myth-wukong", article: "Black_Myth:_Wukong", label: "Black Myth Wukong", domain: "games" },
  { id: "deadlock", article: "Deadlock_(video_game)", label: "Deadlock Valve", domain: "games" },
  { id: "astro-bot", article: "Astro_Bot", label: "Astro Bot", domain: "games" },
  { id: "manor-lords", article: "Manor_Lords", label: "Manor Lords", domain: "games" },
  { id: "enshrouded", article: "Enshrouded", label: "Enshrouded", domain: "games" },
  { id: "concord", article: "Concord_(video_game)", label: "Concord game", domain: "games" },
  { id: "skull-and-bones", article: "Skull_and_Bones_(video_game)", label: "Skull and Bones", domain: "games" },
  { id: "suicide-squad-ktjl", article: "Suicide_Squad:_Kill_the_Justice_League", label: "Suicide Squad Kill the Justice League", domain: "games" },
  { id: "xdefiant", article: "XDefiant", label: "XDefiant", domain: "games" },
  { id: "the-finals", article: "The_Finals", label: "The Finals game", domain: "games" },
  { id: "lethal-company", article: "Lethal_Company", label: "Lethal Company", domain: "games" },
  // music, TV, internet culture
  { id: "chappell-roan", article: "Chappell_Roan", label: "Chappell Roan", domain: "culture" },
  { id: "brat", article: "Brat_(album)", label: "Charli XCX Brat", domain: "culture" },
  { id: "espresso", article: "Espresso_(Sabrina_Carpenter_song)", label: "Sabrina Carpenter Espresso", domain: "culture" },
  { id: "not-like-us", article: "Not_Like_Us", label: "Not Like Us Kendrick Lamar", domain: "culture" },
  { id: "hawk-tuah", article: "Hawk_Tuah_girl", label: "Hawk Tuah", domain: "culture" },
  { id: "moo-deng", article: "Moo_Deng", label: "Moo Deng hippo", domain: "culture" },
  { id: "pesto", article: "Pesto_(penguin)", label: "Pesto penguin", domain: "culture" },
  { id: "baby-reindeer", article: "Baby_Reindeer", label: "Baby Reindeer", domain: "tv" },
  { id: "shogun", article: "Shōgun_(2024_TV_series)", label: "Shogun FX series", domain: "tv" },
  { id: "fallout-tv", article: "Fallout_(American_TV_series)", label: "Fallout TV series", domain: "tv" },
  { id: "the-bear", article: "The_Bear_(TV_series)", label: "The Bear series", domain: "tv" },
  { id: "3-body-problem", article: "3_Body_Problem_(TV_series)", label: "3 Body Problem Netflix", domain: "tv" },
  { id: "the-acolyte", article: "The_Acolyte", label: "The Acolyte", domain: "tv" },
  { id: "stanley-cup", article: "Stanley_(brand)", label: "Stanley cup tumbler", domain: "culture" },
  { id: "skibidi", article: "Skibidi_Toilet", label: "Skibidi Toilet", domain: "culture" },
  { id: "grimace-shake", article: "Grimace_(character)", label: "Grimace shake", domain: "culture" },
  { id: "demure", article: "Very_demure,_very_mindful", label: "very demure very mindful", domain: "culture" },
  { id: "raygun", article: "Raygun_(breakdancer)", label: "Raygun breakdancer", domain: "culture" },
  { id: "quiet-luxury", article: "Quiet_luxury", label: "quiet luxury", domain: "culture" },
  { id: "girl-dinner", article: "Girl_dinner", label: "girl dinner", domain: "culture" },
  // health and consumer
  { id: "ozempic", article: "Semaglutide", label: "Ozempic", domain: "health" },
  { id: "zepbound", article: "Tirzepatide", label: "Zepbound tirzepatide", domain: "health" },
  { id: "prime-drink", article: "Prime_(drink)", label: "Prime hydration drink", domain: "consumer" },
  { id: "temu", article: "Temu", label: "Temu", domain: "consumer" },
];

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function pageviews(article: string, year = YEAR): Promise<Map<string, number>> {
  const url = `https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/en.wikipedia/all-access/user/${encodeURIComponent(article)}/daily/${year - 1}0701/${year}1231`;
  for (let attempt = 0; attempt < 6; attempt++) {
    const res = await fetch(url, { headers: { "User-Agent": UA } }).catch(() => null); // network error → retry
    if (!res) {
      await sleep(2000 * 2 ** attempt);
      continue;
    }
    if (res.status === 404) return new Map(); // article did not exist in the window
    if (res.status === 429 || res.status >= 500) {
      await sleep(2000 * 2 ** attempt);
      continue;
    }
    if (!res.ok) throw new Error(`${article}: HTTP ${res.status}`);
    const j = (await res.json()) as { items: { timestamp: string; views: number }[] };
    return new Map(j.items.map((x) => [`${x.timestamp.slice(0, 4)}-${x.timestamp.slice(4, 6)}-${x.timestamp.slice(6, 8)}`, x.views]));
  }
  throw new Error(`${article}: rate limited`);
}

const median = (xs: number[]) => {
  const s = [...xs].sort((x, y) => x - y);
  return s.length ? s[Math.floor(s.length / 2)]! : 0;
};

export function mainstream(views: Map<string, number>, year = YEAR): { label: "exploded" | "faded" | "already_mainstream"; refDate: string; baseline: number; peak7: number; ratio: number } {
  const v = (d: string) => views.get(d) ?? 0;
  const mean7 = (d: string) => [0, 1, 2, 3, 4, 5, 6].reduce((s, i) => s + v(addDays(d, -i)), 0) / 7;
  let peak = { d: `${year}-01-07`, m: 0 };
  for (let d = `${year}-01-07`; d <= `${year}-12-31`; d = addDays(d, 1)) {
    const m = mean7(d);
    const base = median(Array.from({ length: 61 }, (_, i) => v(addDays(d, -90 + i))));
    if (m >= Math.max(5 * base, 3000)) {
      // already mainstream when the year began (qualifies on its first scannable day): not an emerging trend of the year
      if (d === `${year}-01-07`) return { label: "already_mainstream", refDate: addDays(d, -6), baseline: base, peak7: Math.round(m), ratio: base ? Math.round((m / base) * 10) / 10 : Infinity };
      return { label: "exploded", refDate: addDays(d, -6), baseline: base, peak7: Math.round(m), ratio: base ? Math.round((m / base) * 10) / 10 : Infinity };
    }
    if (m > peak.m) peak = { d, m };
  }
  const base = median(Array.from({ length: 61 }, (_, i) => v(addDays(peak.d, -90 + i))));
  return { label: "faded", refDate: addDays(peak.d, -6), baseline: base, peak7: Math.round(peak.m), ratio: base ? Math.round((peak.m / base) * 10) / 10 : Infinity };
}

export function sourceType(url: string): string {
  const h = (() => {
    try {
      return new URL(url).hostname.replace(/^www\./, "");
    } catch {
      return "";
    }
  })();
  if (/(^|\.)reddit\.com$/.test(h)) return "reddit";
  if (h === "news.ycombinator.com") return "hn";
  if (/(^|\.)github\.(com|io)$/.test(h)) return "github";
  if (/arxiv\.org|openreview\.net|semanticscholar|acm\.org|nature\.com|biorxiv|medrxiv/.test(h)) return "paper";
  if (/forum|discourse|resetera|neogaf|steamcommunity|lemmy|kbin|community\.|boards\./.test(h) || /\/forum|\/threads?\//.test(url)) return "forum";
  if (/twitter\.com|x\.com|tiktok\.com|instagram\.com|youtube\.com|threads\.net|bsky\.app|mastodon|t\.me|discord/.test(h)) return "social";
  if (/substack\.com|medium\.com|blog|wordpress|ghost\.io|dev\.to|hashnode/.test(h) || /\/blog\//.test(url)) return "blog";
  if (/reuters|bloomberg|cnbc|theverge|techcrunch|wired|bbc|nytimes|guardian|cnn|forbes|engadget|arstechnica|polygon|ign\.com|kotaku|pcgamer|variety|billboard|rollingstone|pitchfork|hollywoodreporter|deadline\.com|axios|businessinsider|wsj|washingtonpost|apnews|nbcnews|theguardian|vulture|eurogamer|gamespot|9to5|macrumors|zdnet|venturebeat|coindesk|cointelegraph|decrypt|theblock|dexerto|rockpapershotgun|gameinformer|pcgamesn|gematsu|shacknews|nme\.com|techraptor|dotesports|thegamer|gamesradar|vg247|destructoid|screenrant|collider|ew\.com|people\.com|vice\.com|mashable|gizmodo|cnet|tomsguide|tomshardware|androidauthority|thenextweb|siliconangle|theinformation/.test(h)) return "news";
  return "web";
}

const verdicts = z.object({ relevant: z.array(z.number().int()) });

async function main() {
  const { timeMachineSearch } = await import("../src/lib/keenable/client");
  const { judgeJson } = await import("../src/sandbox/judge");
  mkdirSync(DIR, { recursive: true });
  const list: typeof CANDIDATES = a.candidates ? JSON.parse(readFileSync(a.candidates, "utf8")) : CANDIDATES;
  const cands = list.filter((c) => !a.only || c.id === a.only);
  const trends: Record<string, unknown>[] = [];
  const places: Record<string, unknown>[] = [];
  let judgeCalls = 0;
  let mined = 0;
  const write = () => {
    const exploded = trends.filter((t) => t.outcome === "exploded").length;
    const meta = { builtAt: new Date().toISOString(), year: YEAR, rule: "exploded = first day of the year whose 7-day mean pageviews ≥ max(5 × median of [d−90, d−30], 3000); faded = never; topics already mainstream on the first scannable day are skipped; right places = Keenable Time Machine results as of the reference date, captured in the 365 days before it, naming the topic, judged relevant by Verda Flash in batches of 20, earliest 25 kept", judgeModel: config.LLM_MODEL_FAST, judgeCalls, candidatesMined: mined, exploded, faded: trends.length - exploded };
    writeFileSync(join(DIR, "trends.json"), JSON.stringify({ ...meta, trends }, null, 1) + "\n");
    writeFileSync(join(DIR, "places.json"), JSON.stringify(places, null, 1) + "\n");
  };
  for (const c of cands) {
    try {
      await buildOne(c);
      write();
    } catch (e) {
      console.log(`  FAILED ${c.id}: ${(e as Error).message.slice(0, 160)}`);
    }
  }
  async function buildOne(c: (typeof CANDIDATES)[number]) {
    const views = await pageviews(c.article);
    await sleep(400);
    if (!views.size) {
      console.log(`  skip ${c.id}: no pageviews for ${c.article}`);
      return;
    }
    const m = mainstream(views);
    if (m.label === "already_mainstream") {
      console.log(`  skip ${c.id}: already mainstream on ${m.refDate} (not an emerging trend of ${YEAR})`);
      return;
    }
    const asOf = `${m.refDate}T00:00:00Z`;
    const earliest = addDays(m.refDate, -365);
    const hints = ["", " reddit", " hacker news", " forum", c.tech ? " github" : " fans", " blog"];
    const seen = new Map<string, { url: string; title: string; snippet: string; capturedAt: string }>();
    await Promise.all(
      hints.map(async (h) => {
        try {
          const res = await timeMachineSearch(`${c.label}${h}`, asOf, { maxResults: 25 });
          for (const p of res.results)
            if (p.capturedAt && p.capturedAt < asOf && p.capturedAt.slice(0, 10) >= earliest && !seen.has(p.url)) seen.set(p.url, { url: p.url, title: p.title, snippet: p.snippet, capturedAt: p.capturedAt });
        } catch (e) {
          console.log(`  ${c.id}: search "${c.label}${h}" failed: ${(e as Error).message}`);
        }
      }),
    );
    mined += seen.size;
    // no-LLM prefilter: the page must at least name the topic (any distinctive word of the label)
    const words = c.label.toLowerCase().split(/\s+/).filter((w) => w.length >= 4 && !["series", "music", "game", "drink", "social", "editor", "browser", "language", "programming", "software", "engineer"].includes(w));
    const named = [...seen.values()].filter((p) => words.some((w) => `${p.title} ${p.snippet} ${p.url}`.toLowerCase().includes(w)));
    const relevant: typeof named = [];
    for (let i = 0; i < named.length; i += 20) {
      const batch = named.slice(i, i + 20);
      try {
        judgeCalls++;
        const r = await judgeJson(verdicts, [
          {
            role: "system",
            content: `You check search results for a dataset about early signals of the trend "${c.label}" (Wikipedia: ${c.article.replace(/_/g, " ")}). A result is relevant when its title/snippet is specifically about this topic (not a homonym) and shows people discussing, using, announcing or reacting to it. Reply as JSON {"relevant": [indices]}.`,
          },
          { role: "user", content: batch.map((p, k) => `${k}. ${p.title} — ${p.snippet.slice(0, 220)} (${p.url})`).join("\n") },
        ]);
        for (const k of r.relevant) if (batch[k]) relevant.push(batch[k]);
      } catch (e) {
        console.log(`  ${c.id}: judge failed: ${(e as Error).message.slice(0, 100)}`);
      }
    }
    const ranked = relevant.sort((x, y) => x.capturedAt.localeCompare(y.capturedAt)).slice(0, 25);
    ranked.forEach((p, rank) =>
      places.push({
        trendId: c.id,
        rank: rank + 1,
        url: p.url,
        domain: new URL(p.url).hostname.replace(/^www\./, ""),
        type: sourceType(p.url),
        capturedAt: p.capturedAt,
        leadDays: Math.round((Date.parse(asOf) - Date.parse(p.capturedAt)) / 86_400_000),
        title: p.title,
        snippet: p.snippet.slice(0, 300),
        origin: "mined",
      }),
    );
    trends.push({ id: c.id, label: c.label, article: c.article, domain: c.domain, outcome: m.label, mainstreamDate: m.label === "exploded" ? m.refDate : null, referenceDate: m.refDate, baselineViews: m.baseline, peak7DayMeanViews: m.peak7, ratio: m.ratio, candidates: seen.size, named: named.length, places: ranked.length });
    console.log(`  ${c.id.padEnd(22)} ${m.label.padEnd(8)} ref ${m.refDate} (×${m.ratio}, peak ${m.peak7}/day) candidates ${seen.size} named ${named.length} places ${ranked.length}`);
  }
  write();
  const exploded = trends.filter((t) => t.outcome === "exploded").length;
  // deterministic 30-place sample for the manual relevance check (every 1/30th place)
  const step = Math.max(1, Math.floor(places.length / 30));
  const sample = places.filter((_, i) => i % step === 0).slice(0, 30).map((p) => ({ ...p, check: null as null | "relevant" | "not_relevant" }));
  if (!existsSync(join(DIR, "sample-check.json"))) writeFileSync(join(DIR, "sample-check.json"), JSON.stringify(sample, null, 1) + "\n");
  console.log(`trend-sources: ${trends.length} trends (${exploded} exploded, ${trends.length - exploded} faded), ${places.length} right places, ${mined} candidates mined, ${judgeCalls} judge calls`);
}

if (process.argv[1]?.endsWith("build-trend-sources.ts"))
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
