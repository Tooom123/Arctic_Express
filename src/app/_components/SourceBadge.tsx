import type { DataSource } from "../_lib/useRunStream";

/** Where the numbers on screen come from (rule: no made-up numbers presented as real). */
export function SourceBadge({ source }: { source: DataSource; what?: string }) {
  if (source === "loading") return <span className="badge">Connecting…</span>;
  if (source === "live")
    return (
      <span className="badge" title="Streamed live from the HINDSIGHT API">
        <span className="dot dot-live" /> Live
      </span>
    );
  if (source === "recorded")
    return (
      <span className="badge" title="A real run recorded by the harness (data/demo/runs), replayed event by event. Nothing generated.">
        Recorded run
      </span>
    );
  if (source === "replay")
    return (
      <span className="badge" title="A finished run of this API, replayed from its real event log.">
        Replay of a real run
      </span>
    );
  if (source === "live-sample")
    return (
      <span className="badge" title="Served by the API's placeholder runner: no market numbers.">
        Placeholder runner
      </span>
    );
  return <span className="badge">Offline</span>;
}
