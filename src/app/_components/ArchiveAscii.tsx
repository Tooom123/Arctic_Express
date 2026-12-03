/**
 * The one ASCII element (owner: SHOW): a web archive split at the simulated day D. Left: what the agent can read.
 * Right: invisible to it. × = a look ahead, blocked. Illustration only: no data. Deterministic, server-rendered.
 */
const SITES = ["reuters.com", "sec.gov", "nasdaq.com", "bloomberg.com", "coindesk.com", "ft.com"];
const COLS = 34;
const D = 20;

function rand(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function ArchiveAscii() {
  const r = rand(11);
  return (
    <pre className="ascii" aria-label="Illustration: the archive as the agent sees it on day D">
      {SITES.map((site, i) => {
        let before = "";
        let after = "";
        const density = 0.4 + r() * 0.35;
        for (let c = 0; c < COLS; c++) {
          const hit = r() < density;
          if (c < D) before += hit ? "|" : r() < 0.5 ? "." : " ";
          else after += hit ? (i === 2 && c === D + 4 ? "×" : ":") : " ";
        }
        return (
          <span key={site} className="ascii-row">
            <span className="ascii-dim">{site.padEnd(14, " ")}</span>
            {before}
            <b>┃</b>
            <span className="ascii-dim">{after}</span>
            {"\n"}
          </span>
        );
      })}
      <span className="ascii-row">
        {"".padEnd(14, " ")}
        {"as it was".padStart(D - 1, " ")} <b>D</b>
        <span className="ascii-dim"> after: hidden</span>
      </span>
    </pre>
  );
}
