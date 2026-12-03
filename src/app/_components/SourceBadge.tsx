import type { DataSource } from "../_lib/useRunStream";

/** Shows where the numbers on screen come from. Rule: no made-up numbers presented as real. */
export function SourceBadge({ source, what }: { source: DataSource; what?: string }) {
  if (source === "loading") return <span className="pill">Connecting…</span>;
  if (source === "live")
    return (
      <span className="live-badge" title="Data from the HINDSIGHT API">
        <span className="dot pulse" /> LIVE API
      </span>
    );
  if (source === "recorded")
    return (
      <span className="live-badge" title="A real run recorded by the HINDSIGHT harness (data/demo/runs), replayed event by event. Nothing generated.">
        ● RECORDED RUN
      </span>
    );
  if (source === "replay")
    return (
      <span className="live-badge" title="A finished run of this API, replayed from its real event log.">
        ● REAL RUN · REPLAY
      </span>
    );
  if (source === "live-sample")
    return (
      <span className="sample-badge" title="Served by the API, but by its placeholder runner: not a recorded run yet.">
        SAMPLE DATA · API
      </span>
    );
  return (
    <span
      className="sample-badge"
      title={`The API is not reachable yet: ${what ?? "these numbers"} are generated sample data, not a recorded run.`}
    >
      SAMPLE DATA
    </span>
  );
}
