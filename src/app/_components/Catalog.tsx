"use client";
/** Benchmarks (ARCHITECTURE §12): live ones prominent, the roadmap compact. GET /api/v1/benchmarks, bundled definitions as fallback. */
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Benchmark } from "@/contracts/types";
import { AUDIENCE, SAMPLE_BENCHMARKS as BUNDLED } from "../_fixtures/benchmarks";
import { getBenchmarks } from "../_lib/api";
import { dayDate, int, stepsInPeriod } from "../_lib/format";
import { LaunchButton } from "./LaunchButton";

const FEATURED = ["mini", "markets"];

function BenchCard({ b }: { b: Benchmark }) {
  const steps = stepsInPeriod(b.dev.from, b.dev.to, b.stepDays);
  const items = b.universe.length;
  const devCost = steps * items * b.creditsPerStepItem;
  return (
    <div className="card bench">
      <div className="row">
        <span className="badge">
          <span className="dot" /> Live
        </span>
        <span className="spacer" />
        <span className="caption">{AUDIENCE[b.kind]}</span>
      </div>
      <h3>{b.name}</h3>
      <p className="muted">{b.description}</p>
      <div className="bench-facts">
        <div>
          <span className="caption">Universe</span>
          <b className="num">{items} assets</b>
        </div>
        <div>
          <span className="caption">Dev period</span>
          <b className="num">
            {dayDate(b.dev.from)} → {dayDate(b.dev.to)}
          </b>
        </div>
        <div>
          <span className="caption">Dev run</span>
          <b className="num">{int(devCost)} credits</b>
        </div>
      </div>
      <p className="caption">
        {steps} weekly steps × {items} assets × {b.creditsPerStepItem} credit{b.creditsPerStepItem > 1 ? "s" : ""}. The hidden period is never shown to the agent.
      </p>
      <div className="row" style={{ gap: 8, marginTop: "auto" }}>
        <LaunchButton what="run" benchmarkId={b.id} label="Start a dev run" />
        <Link className="btn btn-ghost" href={`/arena?b=${b.id}`}>
          Leaderboard
        </Link>
      </div>
    </div>
  );
}

export function Catalog() {
  const [list, setList] = useState<Benchmark[]>(BUNDLED);
  useEffect(() => {
    void getBenchmarks().then((r) => {
      if (r.ok && Array.isArray(r.data) && r.data.length) {
        const ids = new Set(r.data.map((b) => b.id));
        setList([...r.data, ...BUNDLED.filter((b) => b.status === "catalog" && !ids.has(b.id))]);
      }
    });
  }, []);
  const featured = FEATURED.map((id) => list.find((b) => b.id === id && b.status === "live")).filter((b): b is Benchmark => !!b);
  const others = list.filter((b) => !featured.includes(b));
  return (
    <section id="benchmarks" className="section">
      <div className="section-head">
        <div>
          <h2>Benchmarks</h2>
          <p>A period, a universe and one scoring formula for every agent. Pay per simulated step and item.</p>
        </div>
      </div>
      <div className="bench-grid">
        {featured.map((b) => (
          <BenchCard key={b.id} b={b} />
        ))}
      </div>
      <div className="bench-more">
        {others.map((b) => (
          <div key={b.id} className="bench-mini">
            <div className="row" style={{ gap: 8 }}>
              <b>{b.name}</b>
              <span className="spacer" />
              <span className={`badge ${b.status === "live" ? "" : "badge-outline"}`}>{b.status === "live" ? "Live" : "Coming next"}</span>
            </div>
            <p className="small muted">{AUDIENCE[b.kind]}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
