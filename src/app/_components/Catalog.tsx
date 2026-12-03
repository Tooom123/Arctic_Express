"use client";
/** Benchmark catalog (ARCHITECTURE §12, priority 4). GET /api/v1/benchmarks, sample catalog as fallback. */
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Benchmark } from "@/contracts/types";
import { AUDIENCE, SAMPLE_BENCHMARKS } from "../_fixtures/benchmarks";
import { getBenchmarks } from "../_lib/api";
import { int, stepsInPeriod } from "../_lib/format";
import type { DataSource } from "../_lib/useRunStream";
import { LaunchButton } from "./LaunchButton";
import { SourceBadge } from "./SourceBadge";

const KIND_LABEL: Record<Benchmark["kind"], string> = {
  markets: "Markets",
  trends: "Trends",
  prediction: "Prediction",
  startups: "Startups",
};

function BenchCard({ b }: { b: Benchmark }) {
  const steps = stepsInPeriod(b.dev.from, b.dev.to, b.stepDays);
  const items = b.universe.length;
  const devCost = steps * items * b.creditsPerStepItem;
  const live = b.status === "live";
  return (
    <div className={`card bench fade-in ${live ? "" : "catalog"}`}>
      <div className="row">
        <span className={`pill ${live ? "live" : ""}`}>
          {live && <span className="dot" />}
          {live ? "LIVE" : "NEXT"}
        </span>
        <span className="pill">{b.tier.toUpperCase()}</span>
        <span className="spacer" />
        <span className="eyebrow">{KIND_LABEL[b.kind]}</span>
      </div>
      <h3>{b.name}</h3>
      <div className="muted" style={{ fontSize: 15, minHeight: 66 }}>
        {b.description}
      </div>
      <dl className="kv">
        <dt>For</dt>
        <dd>{AUDIENCE[b.kind]}</dd>
        <dt>Universe</dt>
        <dd>{items ? `${items} items` : "data still to build"}</dd>
        <dt>Dev period</dt>
        <dd className="mono" style={{ fontSize: 13 }}>
          {b.dev.from} → {b.dev.to}
        </dd>
        <dt>Step</dt>
        <dd>{b.stepDays === 7 ? "weekly" : `${b.stepDays} days`}</dd>
        <dt>Hidden period</dt>
        <dd>never shown to the agent</dd>
      </dl>
      <div className="row" style={{ alignItems: "baseline", marginTop: 4 }}>
        <span className="price num">{b.creditsPerStepItem} cr</span>
        <span className="muted">per step × item</span>
        <span className="spacer" />
        {live && items > 0 && (
          <span className="faint num" title="steps × items × price">
            dev run ≈ {int(devCost)} cr
          </span>
        )}
      </div>
      {live ? (
        <div className="grid" style={{ gridTemplateColumns: "1fr", gap: 8 }}>
          <LaunchButton what="run" benchmarkId={b.id} label={`Start a dev run · ${int(devCost)} credits`} primary />
          <Link className="btn" href="/runs/demo">
            Watch the demo
          </Link>
        </div>
      ) : (
        <button className="btn" disabled>
          Coming next
        </button>
      )}
    </div>
  );
}

export function Catalog() {
  const [list, setList] = useState<Benchmark[]>(SAMPLE_BENCHMARKS);
  const [source, setSource] = useState<DataSource>("loading");
  useEffect(() => {
    void getBenchmarks().then((r) => {
      if (r.ok && Array.isArray(r.data) && r.data.length) {
        // roadmap entries (status "catalog", ARCHITECTURE §3.2) stay visible until the API lists them
        const ids = new Set(r.data.map((b) => b.id));
        setList([...r.data, ...SAMPLE_BENCHMARKS.filter((b) => b.status === "catalog" && !ids.has(b.id))]);
        setSource("live");
      } else setSource("sample");
    });
  }, []);
  const sorted = [...list].sort((a, b) => (a.status === b.status ? 0 : a.status === "live" ? -1 : 1));
  return (
    <section>
      <div className="row" style={{ marginBottom: 16 }}>
        <h2 style={{ margin: 0, fontSize: 28 }}>Benchmarks</h2>
        <span className="spacer" />
        {source === "sample" ? (
          <span className="pill" title="API unreachable: showing the catalog bundled from data/benchmarks">
            Offline catalog
          </span>
        ) : (
          <SourceBadge source={source} what="this catalog" />
        )}
      </div>
      <div className="bench-grid">
        {sorted.map((b) => (
          <BenchCard key={b.id} b={b} />
        ))}
      </div>
    </section>
  );
}
