/**
 * "The agent pays" panel (owner: SHOW): 402 received → checkout → retry → reserved → settled / refunded.
 * Rows come from real API answers (txlog) and real billing events of the run stream; never generated.
 */
import { int } from "../_lib/format";
import type { TxKind } from "../_lib/txlog";

export interface TxRow {
  key: string;
  kind: TxKind;
  at?: string;
  credits?: number;
  balance?: number;
  label?: string; // overrides the default title
  detail?: string;
}

const META: Record<TxKind, { title: string; icon: string; sign: "" | "+" | "−"; ink?: boolean }> = {
  payment_required: { title: "402 Payment required", icon: "402", sign: "", ink: true },
  checkout_opened: { title: "CREEM checkout opened", icon: "€", sign: "" },
  credited: { title: "Credits added", icon: "+", sign: "+" },
  retry: { title: "Retried the call", icon: "↻", sign: "" },
  reserved: { title: "Credits reserved", icon: "◔", sign: "−" },
  settled: { title: "Settled", icon: "✓", sign: "−", ink: true },
  refunded: { title: "Unplayed part refunded", icon: "↩", sign: "+" },
  failed: { title: "Failed", icon: "!", sign: "" },
};

function time(at?: string): string {
  if (!at) return "";
  const d = new Date(at);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

export function TxPanel({ rows, empty }: { rows: TxRow[]; empty: React.ReactNode }) {
  if (!rows.length) return <div className="small muted">{empty}</div>;
  return (
    <ol className="tx">
      {rows.map((r) => {
        const m = META[r.kind];
        const detail = r.detail ?? [typeof r.balance === "number" ? `balance ${int(r.balance)} cr` : "", time(r.at)].filter(Boolean).join(" · ");
        return (
          <li key={r.key} className="fade-in">
            <span className={`ic ${m.ink ? "ink" : ""}`} aria-hidden>
              {m.icon}
            </span>
            <div style={{ minWidth: 0 }}>
              <div className="t">{r.label ?? m.title}</div>
              {detail && <div className="d">{detail}</div>}
            </div>
            <span className="amt">{typeof r.credits === "number" ? `${m.sign}${int(r.credits)} cr` : ""}</span>
          </li>
        );
      })}
    </ol>
  );
}
