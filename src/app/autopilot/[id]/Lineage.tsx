/** Version timeline v1 → v2 → … (owner: SHOW). One column per round; parallel branches stacked in their column. */
import Link from "next/link";
import { Fragment } from "react";
import { int } from "../../_lib/format";

export interface LineageNode {
  key: string;
  version: number;
  title?: string; // recommendation applied to produce this version
  devScore?: number;
  provenPct?: number;
  credits?: number | null; // null = not billed (shown as —)
  runId?: string;
  state: "kept" | "dropped" | "pending";
  badge?: { text: string; ink?: boolean };
  delta?: number; // dev score vs the version it came from
  branch?: string;
}

export interface LineageRound {
  key: string;
  label: string;
  nodes: LineageNode[];
}

export function signedPct(n: number, digits = 1): string {
  return `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n).toFixed(digits)}%`;
}

export function signed(n: number, digits = 0): string {
  return `${n > 0 ? "+" : n < 0 ? "−" : "±"}${Math.abs(n).toFixed(digits)}`;
}

function Node({ n }: { n: LineageNode }) {
  if (n.state === "pending") {
    return (
      <article className="ap-node pending fade-in" aria-busy="true">
        <div className="ap-node-head">
          <span className="ap-v">v{n.version}</span>
          {n.branch && <span className="caption">branch {n.branch}</span>}
        </div>
        <p className="ap-patch">{n.title ?? "Next patch"}</p>
        <div className="skeleton" style={{ height: 44, width: 72, marginTop: 8 }} />
        <p className="caption ap-pending-copy">
          <span className="dot dot-live" aria-hidden /> Replaying the past with the new config…
        </p>
      </article>
    );
  }
  return (
    <article className={`ap-node ${n.state} fade-in`}>
      <div className="ap-node-head">
        <span className="ap-v">v{n.version}</span>
        {n.branch && <span className="caption">branch {n.branch}</span>}
        <span className="spacer" />
        {n.badge && <span className={`badge ${n.badge.ink ? "badge-ink" : "badge-outline"}`}>{n.badge.text}</span>}
      </div>
      <p className="ap-patch" title={n.title}>
        {n.title ? n.title : <span className="faint">Starting config</span>}
      </p>
      <div className="ap-score-row">
        <span className="ap-score num">{typeof n.devScore === "number" ? n.devScore : "—"}</span>
        {typeof n.delta === "number" && <span className="ap-delta num">{signed(n.delta)}</span>}
      </div>
      <div className="caption">Dev score</div>
      <dl className="ap-facts">
        <div>
          <dt>Proven return</dt>
          <dd className="num">{typeof n.provenPct === "number" ? signedPct(n.provenPct) : "—"}</dd>
        </div>
        <div>
          <dt>Credits</dt>
          <dd className="num">{typeof n.credits === "number" ? int(n.credits) : "—"}</dd>
        </div>
      </dl>
      {n.runId && (
        <Link className="link small ap-node-link" href={`/runs/${encodeURIComponent(n.runId)}/report`}>
          Dev report →
        </Link>
      )}
    </article>
  );
}

export function Lineage({ rounds, queued = 0 }: { rounds: LineageRound[]; queued?: number }) {
  return (
    <div className="ap-flow" role="list">
      {rounds.map((r, i) => (
        <Fragment key={r.key}>
          {i > 0 && <div className="ap-link" aria-hidden />}
          <section className="ap-round" role="listitem" aria-label={r.label}>
            <div className="ap-round-label">{r.label}</div>
            <div className="ap-nodes">
              {r.nodes.map((n) => (
                <Node key={n.key} n={n} />
              ))}
            </div>
          </section>
        </Fragment>
      ))}
      {queued > 0 && (
        <>
          <div className="ap-link faint-link" aria-hidden />
          <section className="ap-round ap-queued" role="listitem">
            <div className="ap-round-label">Up to {queued} more round{queued > 1 ? "s" : ""}</div>
            <div className="ap-nodes">
              <div className="ap-node queued">
                <p className="caption">Stops early after two rounds without a gain, or when the credit budget runs out.</p>
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
