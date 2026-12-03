/** Home = benchmark catalog (owner: track SHOW). Screens: ARCHITECTURE §12. */
import Link from "next/link";
import { Catalog } from "./_components/Catalog";
import { RecordedRuns } from "./_components/RecordedRuns";

export default function Home() {
  return (
    <main className="page">
      <section className="hero">
        <div>
          <div className="eyebrow">A training ground for prediction agents</div>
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
        <div className="card" style={{ padding: 28 }}>
          <div className="eyebrow" style={{ marginBottom: 14 }}>
            Two curves, one truth
          </div>
          <div className="row" style={{ alignItems: "flex-start", gap: 14, marginBottom: 14 }}>
            <i style={{ width: 28, height: 4, marginTop: 10, background: "var(--raw)", borderRadius: 2 }} />
            <div>
              <b>Raw</b>
              <div className="muted">every decision the agent made</div>
            </div>
          </div>
          <div className="row" style={{ alignItems: "flex-start", gap: 14, marginBottom: 20 }}>
            <i style={{ width: 28, height: 4, marginTop: 10, background: "var(--proven)", borderRadius: 2 }} />
            <div>
              <b className="proven">Proven</b>
              <div className="muted">only decisions backed by a page that existed on that day</div>
            </div>
          </div>
          <div className="muted" style={{ marginBottom: 18 }}>
            The gap is what the agent owes to memory and to looking ahead.
          </div>
          <span className="stamp" style={{ fontSize: 20 }}>
            From the future
            <small>cited a page first captured after the date</small>
          </span>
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
