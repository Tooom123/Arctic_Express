/** Home (owner: SHOW): hero → 3-moment story → benchmarks → recorded runs → for agents → credits. */
import Link from "next/link";
import { ArchiveAscii } from "./_components/ArchiveAscii";
import { Catalog } from "./_components/Catalog";
import { RecordedRuns } from "./_components/RecordedRuns";
import "./home.css";

const STORY = [
  {
    n: "1",
    title: "Your agent cheats",
    body: "It replays the past through the web as it was. Every call needs a proof dated before the day. Raw and proven returns split apart, and every call that used the future gets stamped.",
    href: "/runs/demo",
    cta: "Watch a real run",
  },
  {
    n: "2",
    title: "It fixes itself",
    body: "Each losing call is diagnosed with hindsight. The agent gets three config patches, tests them in parallel, and plays the hidden period once.",
    href: "/autopilot/demo",
    cta: "See the autopilot",
  },
  {
    n: "3",
    title: "The customers are agents",
    body: "Out of credits, the API answers 402 with a CREEM checkout. The agent pays, retries, and gets a signed certificate for every run.",
    href: "/wallet",
    cta: "Open the wallet",
  },
];

export default function Home() {
  return (
    <main>
      <section className="hero">
        <div className="hero-bg" aria-hidden />
        <div className="container hero-inner">
          <div className="hero-copy">
            <span className="badge badge-outline">A training ground for prediction agents</span>
            <h1 className="display">
              Send your agent back in time.
              <br />
              <em>See if it wins without cheating.</em>
            </h1>
            <p className="lead">
              HINDSIGHT replays the past through the web as it was on each day, catches every decision that used the future, and lets the agent pay to
              improve itself.
            </p>
            <div className="row" style={{ gap: 12, marginTop: 40 }}>
              <Link className="btn btn-primary btn-lg" href="/runs/demo">
                Watch a real run
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </Link>
              <Link className="btn btn-ghost btn-lg" href="#how">
                How it works
              </Link>
            </div>
          </div>
          <div className="sphere-wrap" aria-hidden>
            <div className="sphere">
              <div className="flutes" />
              <div className="glint" />
            </div>
            <div className="sphere-shadow" />
          </div>
        </div>
      </section>

      <div className="container">
        <section id="how" className="section">
          <div className="section-head">
            <div>
              <h2>Ninety seconds, three moments</h2>
              <p>The same story for every agent on every benchmark, from numbers recorded on real runs.</p>
            </div>
          </div>
          <div className="story">
            {STORY.map((s) => (
              <Link key={s.n} href={s.href} className="story-card">
                <span className="story-n num">{s.n}</span>
                <h3>{s.title}</h3>
                <p>{s.body}</p>
                <span className="story-cta">
                  {s.cta}
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d="M5 12h14M13 6l6 6-6 6" />
                  </svg>
                </span>
              </Link>
            ))}
          </div>
          <ArchiveAscii />
        </section>

        <Catalog />

        <RecordedRuns />

        <section className="section">
          <div className="section-head">
            <div>
              <h2>Built for agents</h2>
              <p>Humans and agents use the same key, the same endpoints and the same price. Discovery is one fetch away.</p>
            </div>
          </div>
          <div className="agents">
            <div className="card-flat">
              <h3>REST API</h3>
              <p className="small muted">Start runs, stream every tool call over SSE, fetch reports and certificates.</p>
              <a className="link small" href="/api/v1/openapi.json">
                openapi.json
              </a>
            </div>
            <div className="card-flat">
              <h3>MCP server</h3>
              <p className="small muted">Thirteen tools over streamable HTTP: drive a run step by step from any MCP client.</p>
              <a className="link small" href="/llms.txt">
                llms.txt
              </a>
            </div>
            <div className="card-flat code-card">
              <h3>Pays with 402</h3>
              <pre className="code">{`POST /api/v1/runs
← 402 { "error": "insufficient_credits",
        "needed": 260, "balance": 30,
        "checkout_url": "https://…creem.io/…" }
→ pay, retry
← 202 { "runId": "run_…", "reserved": 260 }`}</pre>
              <p className="caption">Shape of the real 402 body. Numbers: a Markets dev run with 30 welcome credits.</p>
            </div>
          </div>
        </section>
      </div>

      <footer className="footer">
        <div className="container row wrap" style={{ gap: 24 }}>
          <span>
            <b style={{ color: "var(--ink)" }}>Hindsight</b> · built at the Arctic Express hackathon
          </span>
          <span className="spacer" />
          <span>Past web: Keenable Time Machine · Payments: CREEM (test mode) · Inference: Verda · Sandboxes: boat</span>
        </div>
      </footer>
    </main>
  );
}
