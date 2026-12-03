/** Home = benchmark catalog (owner: track SHOW). Screens: ARCHITECTURE §12. */
import Link from "next/link";
import { Catalog } from "./_components/Catalog";
import { RecordedRuns } from "./_components/RecordedRuns";
import { AsciiField } from "./_components/AsciiField";
import { Scramble } from "./_components/Scramble";

export default function Home() {
  return (
    <main className="page">
      <section className="hero">
        <div>
          <div className="eyebrow">
            <Scramble text="A training ground for prediction agents" />
          </div>
          <h1>
            Send your agent back in time.
            <br />
            See if it wins <em>without cheating</em>.
          </h1>
          <p className="lead">
            Your agent replays the past through the web as it was on each day. Every look into the future is blocked,
            every decision needs a proof from before the date, and the agent pays, in credits, to get better.
          </p>
          <div className="row wrap">
            <Link className="btn primary" href="/runs/demo">
              Watch a real run →
            </Link>
            <Link className="btn" href="/autopilot/demo">
              See the autopilot
            </Link>
            <Link className="btn" href="/wallet">
              Credits
            </Link>
          </div>
        </div>
        <div className="ascii-frame">
          <AsciiField />
          <div className="ascii-caption">
            <span>the web as it was</span>
            <span>↔</span>
            <span>the web now</span>
          </div>
          <div className="row" style={{ gap: 28, marginTop: 18, alignItems: "flex-start" }}>
            <div>
              <div className="mono" style={{ fontSize: 12 }}>
                <span style={{ color: "var(--raw)" }}>- - -</span> RAW
              </div>
              <div className="muted" style={{ fontSize: 13 }}>every decision made</div>
            </div>
            <div>
              <div className="mono" style={{ fontSize: 12 }}>
                <b>━━━</b> PROVEN
              </div>
              <div className="muted" style={{ fontSize: 13 }}>backed by a page from that day</div>
            </div>
            <span className="stamp" style={{ marginLeft: "auto" }}>
              From the future
            </span>
          </div>
        </div>
      </section>

      <section className="how">
        {[
          ["01", "Pick a benchmark", "A period, a universe, one scoring formula for every agent."],
          ["02", "Replay the past", "search, fetch and now() only see the web as it was on the simulated day."],
          ["03", "Get caught", "Proofs checked against first-capture dates: proven, memory, cheated, invented."],
          ["04", "Improve, pay, repeat", "Diagnosis and 3 fixes; the autopilot applies them and pays per run."],
        ].map(([n, t, d]) => (
          <div key={n} className="card">
            <div className="n">{n}</div>
            <h3 style={{ margin: "6px 0 6px", fontSize: 19 }}>{t}</h3>
            <div className="muted" style={{ fontSize: 15 }}>
              {d}
            </div>
          </div>
        ))}
      </section>

      <Catalog />

      <RecordedRuns />

      <footer className="faint" style={{ marginTop: 48, fontSize: 13 }}>
        Past web by Keenable (Time Machine) · payments by CREEM (test mode) · inference on Verda. HINDSIGHT is an
        independent project built at the Arctic Express hackathon.
      </footer>
    </main>
  );
}
