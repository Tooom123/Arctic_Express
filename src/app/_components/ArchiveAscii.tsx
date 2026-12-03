/**
 * The one ASCII element of the product (owner: SHOW): the web archive as the agent sees it on day D.
 * Each row is a site, each mark a captured version. Left of D: readable. Right of D: invisible to the agent.
 * Illustration only: no data, no numbers. Static, deterministic, server-rendered.
 */
const SITES = ["reuters.com", "sec.gov", "nasdaq.com", "bloomberg.com", "techcrunch.com", "coindesk.com", "wikipedia.org", "ft.com"];
const COLS = 104;
const D = 62;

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
  const r = rand(7);
  const rows = SITES.map((site, i) => {
    const before: string[] = [];
    const after: string[] = [];
    const density = 0.35 + r() * 0.4;
    for (let c = 0; c < COLS; c++) {
      const hit = r() < density;
      if (c < D) before.push(hit ? "|" : r() < 0.5 ? "." : " ");
      else after.push(hit ? ":" : " ");
    }
    // two sites where the agent tried to read ahead and was blocked
    const blocked = i === 2 || i === 5 ? 3 + Math.floor(r() * 18) : -1;
    return { site, before: before.join(""), after, blocked };
  });
  return (
    <figure className="archive" aria-label="Illustration: the web archive split at the simulated day D">
      <div className="archive-head">
        <span>The archive, as your agent sees it</span>
        <span className="faint">each mark is a captured version of a page</span>
      </div>
      <pre className="archive-pre">
        {rows.map((row) => (
          <div key={row.site} className="archive-row">
            <span className="archive-site">{row.site.padEnd(16, " ")}</span>
            <span className="archive-before">{row.before}</span>
            <span className="archive-d">┃</span>
            <span className="archive-after">
              {row.after.map((ch, k) =>
                k === row.blocked ? (
                  <span key={k} className="archive-blocked">
                    ×
                  </span>
                ) : (
                  ch
                ),
              )}
            </span>
          </div>
        ))}
        <div className="archive-row archive-axis">
          <span className="archive-site">{"".padEnd(16, " ")}</span>
          <span className="archive-before">{"the web as it was".padStart(D - 2, " ").padEnd(D, " ")}</span>
          <span className="archive-d">D</span>
          <span className="archive-after">{"  the web after: invisible".padEnd(COLS - D, " ")}</span>
        </div>
      </pre>
      <figcaption className="caption">
        <span className="archive-blocked">×</span> a look ahead, blocked by the sandbox. A proof captured after D is stamped <b>From the future</b>.
      </figcaption>
    </figure>
  );
}
