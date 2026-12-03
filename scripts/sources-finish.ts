/**
 * Track SOURCES: finishes a trend-sources shard written by scripts/build-trend-sources.ts (via scripts/sources-build.ts).
 *   npx tsx --env-file-if-exists=.env scripts/sources-finish.ts data/benchmarks/trend-sources/shards/time-2023-a [--rpm 10]
 * 1. Place typing v2: wider domain tables on top of the builder's sourceType (hn, reddit, github, forum, blog, paper,
 *    news, social, web). The builder's type is kept as `typeV1` when it changes.
 * 2. Agent check: every place is re-judged by Verda Flash with a stricter, independent prompt (specific to the topic,
 *    not a homonym, informative on its capture date). Verdict per place in `agentCheck` ("ok" | "rejected");
 *    the rejection rate is the agent-checked error rate. Places are NOT dropped: the rate stays measurable.
 * 3. Writes <shard>/check.json and <shard>/README.md (coverage, counts, method, error rate, cost).
 * Idempotent: places that already carry an agentCheck are not re-judged.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, basename } from "node:path";
import { parseArgs } from "node:util";
import { z } from "zod";
import { config } from "../src/lib/config";

const { values: a, positionals } = parseArgs({ allowPositionals: true, options: { rpm: { type: "string", default: "10" }, "no-judge": { type: "boolean" } } });
// the builder parses process.argv at import: load its sourceType with a neutral argv
let sourceType: (url: string) => string = () => "web";
async function loadBuilderTyping() {
  const saved = process.argv;
  process.argv = [saved[0]!, "sources-finish"];
  sourceType = (await import("./build-trend-sources")).sourceType;
  process.argv = saved;
}
Object.assign(config, { LLM_MAX_RPM: Number(a.rpm) });

const host = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return "";
  }
};
const NEWS = /techradar|gamerant|hypebeast|eonline|usatoday|nypost|latimes|independent\.co\.uk|telegraph\.co\.uk|dailymail|ft\.com|economist\.com|time\.com|npr\.org|cbsnews|abcnews|foxnews|politico|theatlantic|newyorker|slate\.com|salon\.com|huffpost|buzzfeed|insider\.com|fortune\.com|marketwatch|barrons|news\.yahoo|finance\.yahoo|msn\.com|statnews|fiercebiotech|fiercepharma|endpts|space\.com|sciencealert|newscientist|livescience|phys\.org|scientificamerican|quantamagazine|nasaspaceflight|spacenews|theregister|techspot|neowin|windowscentral|androidcentral|digitaltrends|slashgear|gsmarena|notebookcheck|pocket-lint|thurrott|sportskeeda|espn\.|bleacherreport|theathletic|(^|\.)si\.com|cbssports|goal\.com|skysports|consequence\.net|stereogum|complex\.com|hiphopdx|xxlmag|uproxx|thefader|indiewire|slashfilm|cinemablend|comicbook\.com|gamesindustry\.biz|videogameschronicle|pushsquare|nintendolife|purexbox|gamingbolt|wccftech|siliconera|insider-gaming|dualshockers|twinfinite|pcinvasion|bitcoinmagazine|blockworks|dlnews|thedefiant|crypto\.news|u\.today|beincrypto|cryptoslate|cryptopotato|benzinga|seekingalpha|fool\.com|investing\.com|thestreet|cnet\.com|newsweek|semafor|thedailybeast|rollingstone|teenvogue|vogue\.com|elle\.com|allure|glamour|cosmopolitan|refinery29|today\.com|nbcsports|sciencedaily|medicalxpress|healthline|medscape|biospace|cnbc|sky\.com|aljazeera|dw\.com|france24|euronews|lemonde|spiegel|scmp\.com|japantimes|hindustantimes|timesofindia|ndtv|indianexpress|abc\.net\.au|smh\.com\.au|cbc\.ca|globalnews|theconversation|404media|platformer|stratechery|semianalysis|restofworld|protocol\.com|siliconangle|marktechpost|analyticsindiamag|the-decoder|venturebeat|hothardware|anandtech|servethehome|tweaktown|kitguru|overclock3d|guru3d|videocardz|wired\.co\.uk/;
const PAPER = /pubmed|ncbi\.nlm\.nih\.gov|sciencedirect|springer|wiley\.com|cell\.com|thelancet|nejm\.org|jamanetwork|bmj\.com|ssrn|iopscience|pnas\.org|science\.org|aps\.org|researchgate|aclanthology|ieee\.org|papers\.nips|proceedings\.mlr|frontiersin|mdpi\.com|plos\.org|cdc\.gov\/mmwr|eurosurveillance|who\.int\/publications|aanda\.org|iau\.org|minorplanetcenter|cneos\.jpl|huggingface\.co\/papers|paperswithcode/;
const FORUM = /stackexchange|stackoverflow|quora\.com|gamefaqs|4chan|4channel|tildes\.net|lobste\.rs|slashdot|somethingawful|bitcointalk|ethresear\.ch|boardgamegeek|fark\.com|metafilter|head-fi|avsforum|neogaf|resetera|kiwifarms|xda-developers\.com\/.*threads|teamblind|lemmy\.|kbin\.|hexbear|feddit|forums?\./;
const BLOG = /blogspot|tumblr|typepad|livejournal|beehiiv|buttondown|mirror\.xyz|paragraph\.xyz|notion\.site|newsletter|bearblog|write\.as|micro\.blog|posthaven|svbtle|hey\.com\/|lesswrong|alignmentforum|astralcodexten|marginalrevolution|simonwillison|danluu|jvns|blog\./;
const SOCIAL = /youtu\.be|youtube\.com|linkedin\.com|facebook\.com|pinterest\.|twitch\.tv|warpcast|nitter|truthsocial|vk\.com|weibo|bilibili|douyin|snapchat/;
const GITHUB = /(^|\.)github\.(com|io)$|githubusercontent|gitlab\.com|codeberg\.org|sourceforge\.net|bitbucket\.org/;

export function sourceTypeV2(url: string): string {
  const h = host(url);
  const hu = `${h}${(() => {
    try {
      return new URL(url).pathname;
    } catch {
      return "";
    }
  })()}`.toLowerCase();
  if (/(^|\.)reddit\.com$|^redd\.it$/.test(h)) return "reddit";
  if (h === "news.ycombinator.com" || h === "hn.algolia.com") return "hn";
  if (GITHUB.test(h)) return "github";
  if (/arxiv\.org|openreview\.net|semanticscholar|acm\.org|nature\.com|biorxiv|medrxiv/.test(h) || PAPER.test(hu)) return "paper";
  if (FORUM.test(hu) || /\/forums?\/|\/threads?\/|\/discussions?\/|\/topic\/|showthread|viewtopic/.test(hu)) return "forum";
  if (SOCIAL.test(h)) return "social";
  const v1 = sourceType(url);
  if (v1 !== "web") return v1;
  if (NEWS.test(h) || /^(abc|nbc|cbs|fox|kare|kxan|wsb|wfaa|khou|ktla|wral|wcvb)\d*|^\d+abc\.com|news/.test(h) || /\/news\//.test(hu)) return "news";
  if (BLOG.test(hu) || /\/posts?\/|\/\d{4}\/\d{2}\/[a-z0-9-]+/.test(hu)) return "blog";
  return "web";
}

type Place = { trendId: string; url: string; type: string; typeV1?: string; title: string; snippet: string; capturedAt: string; leadDays: number; agentCheck?: "ok" | "rejected" };
type Trend = { id: string; label: string; article: string; domain: string; outcome: string; mainstreamDate: string | null; referenceDate: string; places: number };

async function finish(dir: string) {
  const { judgeJson } = await import("../src/sandbox/judge");
  const { measureCost } = await import("../src/lib/cache/cost");
  const tj = JSON.parse(readFileSync(join(dir, "trends.json"), "utf8")) as { year?: number; judgeCalls: number; candidatesMined: number; trends: Trend[] };
  const places = JSON.parse(readFileSync(join(dir, "places.json"), "utf8")) as Place[];
  for (const p of places) {
    const v1 = p.typeV1 ?? p.type;
    p.type = sourceTypeV2(p.url);
    if (p.type !== v1) p.typeV1 = v1;
    else delete p.typeV1;
  }
  const retyped = places.filter((p) => p.typeV1).length;
  // flags (optional field): M on the first days of the year = already mainstream when the year began (article created
  // just before, baseline 0), not an early → mainstream transition inside the year; tiny peaks = weak pageview evidence
  for (const t of tj.trends as (Trend & { peak7DayMeanViews?: number; sourcesFlags?: string[] })[]) {
    const flags: string[] = [];
    if (t.mainstreamDate && t.mainstreamDate <= `${tj.year ?? 2024}-01-07`) flags.push("year-start-boundary");
    if ((t.peak7DayMeanViews ?? 0) < 100) flags.push("low-pageviews");
    if (flags.length) t.sourcesFlags = flags;
  }
  writeFileSync(join(dir, "trends.json"), JSON.stringify(tj, null, 1) + "\n");
  let checkCalls = 0;
  const { cost } = await measureCost(async () => {
    if (a["no-judge"]) return;
    for (const t of tj.trends) {
      const todo = places.filter((p) => p.trendId === t.id && !p.agentCheck);
      for (let i = 0; i < todo.length; i += 20) {
        const batch = todo.slice(i, i + 20);
        try {
          checkCalls++;
          const r = await judgeJson(z.object({ ok: z.array(z.number().int()) }), [
            {
              role: "system",
              content: `You audit a dataset of early web sources about "${t.label}" (English Wikipedia article: ${t.article.replace(/_/g, " ")}). Each line is a page with the date it was captured. Keep a page only if its title/snippet is specifically about this exact subject (not a homonym, not a different product/person/work with a similar name, not a generic page that merely contains the words), so that someone reading it on its capture date would learn something about "${t.label}". Be strict. Reply as JSON {"ok": [indices of pages to keep]}.`,
            },
            { role: "user", content: batch.map((p, k) => `${k}. [${p.capturedAt.slice(0, 10)}] ${p.title} — ${p.snippet.slice(0, 260)} (${p.url})`).join("\n") },
          ]);
          const ok = new Set(r.ok);
          batch.forEach((p, k) => (p.agentCheck = ok.has(k) ? "ok" : "rejected"));
        } catch (e) {
          console.log(`  ${t.id}: check failed: ${(e as Error).message.slice(0, 100)}`);
        }
      }
    }
  });
  writeFileSync(join(dir, "places.json"), JSON.stringify(places, null, 1) + "\n");
  const checked = places.filter((p) => p.agentCheck);
  const rejected = checked.filter((p) => p.agentCheck === "rejected").length;
  const prev = existsSync(join(dir, "check.json")) ? (JSON.parse(readFileSync(join(dir, "check.json"), "utf8")) as { checkCostUsd?: number; checkCalls?: number }) : {};
  const check = {
    checkedAt: new Date().toISOString(),
    kind: "agent-checked",
    model: config.LLM_MODEL_FAST,
    placesChecked: checked.length,
    placesRejected: rejected,
    agentErrorRate: checked.length ? Math.round((rejected / checked.length) * 1000) / 1000 : null,
    checkCalls: (prev.checkCalls ?? 0) + checkCalls,
    checkCostUsd: Math.round(((prev.checkCostUsd ?? 0) + cost.totalUsd) * 10000) / 10000,
    retypedV2: retyped,
  };
  writeFileSync(join(dir, "check.json"), JSON.stringify(check, null, 1) + "\n");
  const build = existsSync(join(dir, "cost.json")) ? (JSON.parse(readFileSync(join(dir, "cost.json"), "utf8")) as { totalUsd: number; keenableUsd: number; llmUsd: number; seconds: number }) : null;
  const exploded = tj.trends.filter((t) => t.outcome === "exploded");
  const count = (xs: string[]) => Object.entries(xs.reduce<Record<string, number>>((m, x) => ((m[x] = (m[x] ?? 0) + 1), m), {})).sort((x, y) => y[1] - x[1]);
  const lead = places.map((p) => p.leadDays).sort((x, y) => x - y);
  const med = lead.length ? lead[Math.floor(lead.length / 2)] : 0;
  const early = places.filter((p) => ["hn", "reddit", "github", "forum", "blog", "paper"].includes(p.type)).length;
  const name = basename(dir);
  const md = `# Shard ${name} (track SOURCES)

Ground truth of the right places to spot past trends early, same schema as the core set ([docs/BENCHMARK-SOURCES.md](../../../../../docs/BENCHMARK-SOURCES.md)).

## Coverage
- Year labelled: **${tj.year ?? 2024}** · domains: ${count(tj.trends.map((t) => t.domain)).map(([d, n]) => `${d} ${n}`).join(", ")}
- **${tj.trends.length} trends**: ${exploded.length} exploded, ${tj.trends.length - exploded.length} faded
- **${places.length} dated places** (${tj.candidatesMined} candidates mined), median lead time ${med} days before the reference date
- Place types: ${count(places.map((p) => p.type)).map(([d, n]) => `${d} ${n}`).join(", ")} — early-community types (hn, reddit, github, forum, blog, paper): ${early}
- Flagged \`year-start-boundary\` (already mainstream when the year began): ${tj.trends.filter((t) => (t as { sourcesFlags?: string[] }).sourcesFlags?.includes("year-start-boundary")).map((t) => t.id).join(", ") || "none"}
- Flagged \`low-pageviews\` (peak 7-day mean < 100/day, weak label evidence): ${tj.trends.filter((t) => (t as { sourcesFlags?: string[] }).sourcesFlags?.includes("low-pageviews")).map((t) => t.id).join(", ") || "none"}
- Trends with 0 places:${tj.trends.filter((t) => !t.places).map((t) => t.id).join(", ") || "none"}

## Method
1. Candidates: \`data/benchmarks/trend-sources/candidates/${name}.json\` (resolved to canonical Wikipedia articles by \`scripts/sources-candidates.py\`; ids never reused).
2. Built with HARNESS's unchanged builder through \`scripts/sources-build.ts\` (adds the cost meter): Wikipedia pageviews label (mainstream = first day of the year whose 7-day mean ≥ max(5 × baseline, 3,000/day), else faded), Keenable Time Machine search as of the reference date, pages captured in the 365 days before it, Verda Flash relevance judge in batches of 20, earliest 25 kept.
3. Finished by \`scripts/sources-finish.ts\`: place typing v2 (${retyped} places retyped, old type kept in \`typeV1\`) and an independent, stricter Verda Flash re-check of every place (\`agentCheck\`).

## Quality
- **Agent-checked** (${check.model}, ${check.placesChecked} places): ${check.placesRejected} rejected → error rate **${check.agentErrorRate === null ? "n/a" : (check.agentErrorRate * 100).toFixed(1) + "%"}**.
- **Human-checked**: see \`data/benchmarks/trend-sources/human-check-sources.json\` (50 places across the SOURCES shards, checked by Kushaal; rate reported in docs/TRACKS.md once done).

## Cost (measured)
- Build: ${build ? `$${build.totalUsd.toFixed(3)} (Keenable $${build.keenableUsd.toFixed(3)}, Verda $${build.llmUsd.toFixed(4)}), ${tj.judgeCalls} judge calls, ${build.seconds}s` : `not metered, ${tj.judgeCalls} judge calls`}
- Check: $${check.checkCostUsd.toFixed(4)} (${check.checkCalls} Verda calls)
- Not metered: a first batch attempt that crashed on Wikimedia rate limits (its Keenable reads are cached and show as $0 here).
`;
  writeFileSync(join(dir, "README.md"), md);
  console.log(`${name}: ${tj.trends.length} trends (${exploded.length} exploded), ${places.length} places, retyped ${retyped}, agent error ${check.agentErrorRate}, build $${build?.totalUsd.toFixed(3)}, check $${check.checkCostUsd}`);
}

if (process.argv[1]?.endsWith("sources-finish.ts"))
  (async () => {
    await loadBuilderTyping();
    for (const d of positionals) await finish(d);
  })().catch((e) => {
    console.error(e);
    process.exit(1);
  });
