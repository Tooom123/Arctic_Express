"use client";
/**
 * Starts a real run or autopilot session through the public API (owner: SHOW). Out of credits, the API answers
 * 402 with a CREEM checkout_url: the button turns into the same flow an agent follows — pay, then retry.
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { checkoutUrlOf, startAutopilot, startRun } from "../_lib/api";
import { int } from "../_lib/format";
import { appendTx, attachPending } from "../_lib/txlog";

type Pay = { needed?: number; balance?: number; url: string | null; opened: boolean };

export function LaunchButton({
  what,
  benchmarkId,
  label,
  primary,
  size,
}: {
  what: "run" | "autopilot";
  benchmarkId: string;
  label: string;
  primary?: boolean;
  size?: "sm" | "lg";
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; href?: string } | null>(null);
  const [pay, setPay] = useState<Pay | null>(null);

  const go = async () => {
    setBusy(true);
    setMsg(null);
    const r = what === "run" ? await startRun(benchmarkId) : await startAutopilot(benchmarkId, { maxIterations: 3 });
    setBusy(false);
    if (r.ok) {
      const id = "runId" in r.data ? r.data.runId : (r.data as { id: string }).id;
      if (pay) appendTx({ kind: "retry", benchmarkId, note: what === "run" ? "run accepted after payment" : "autopilot accepted after payment" });
      if (what === "run") attachPending(benchmarkId, id);
      setPay(null);
      router.push(what === "run" ? `/runs/${encodeURIComponent(id)}` : `/autopilot/${encodeURIComponent(id)}`);
      return;
    }
    if (r.status === 402) {
      const b = (r.body ?? {}) as { needed?: number; balance?: number };
      const url = checkoutUrlOf(r.body);
      appendTx({ kind: "payment_required", benchmarkId, credits: b.needed, balance: b.balance, url: url ?? undefined });
      setPay({ needed: b.needed, balance: b.balance, url, opened: false });
      return;
    }
    if (r.status === 401) setMsg({ text: "Connect an API key first.", href: "/wallet" });
    else if (r.status === 403) setMsg({ text: "This agent is shared: connect your own key.", href: "/wallet" });
    else if (r.status === 429) setMsg({ text: "Daily spending cap reached." });
    else setMsg({ text: `Could not start (${r.status ? `HTTP ${r.status}` : "offline"}).` });
  };

  const openCheckout = () => {
    if (!pay?.url) return;
    appendTx({ kind: "checkout_opened", benchmarkId, url: pay.url });
    window.open(pay.url, "_blank", "noopener");
    setPay({ ...pay, opened: true });
  };

  const cls = `btn ${primary ? "btn-primary" : ""} ${size === "sm" ? "btn-sm" : size === "lg" ? "btn-lg" : ""}`;

  return (
    <div className="launch">
      {!pay && (
        <button className={cls} onClick={go} disabled={busy}>
          {busy ? "Starting…" : label}
        </button>
      )}
      {pay && (
        <div className="paysheet fade-in" role="status">
          <div className="row" style={{ gap: 8 }}>
            <span className="badge badge-ink num">402</span>
            <b>Payment required</b>
          </div>
          <p className="small muted" style={{ marginTop: 8 }}>
            {typeof pay.needed === "number" ? (
              <>
                Needs <b className="num">{int(pay.needed)}</b> credits, balance <b className="num">{int(pay.balance ?? 0)}</b>.
              </>
            ) : (
              "Not enough credits."
            )}{" "}
            Pay with CREEM (test card 4111 1111 1111 1111), then retry.
          </p>
          <div className="row" style={{ marginTop: 12, gap: 8 }}>
            {pay.url && (
              <button className={`btn btn-sm ${pay.opened ? "" : "btn-primary"}`} onClick={openCheckout}>
                {pay.opened ? "Checkout opened" : "Pay with CREEM"}
              </button>
            )}
            <button className={`btn btn-sm ${pay.opened ? "btn-ink" : ""}`} onClick={go} disabled={busy}>
              {busy ? "Retrying…" : "Retry"}
            </button>
            <button className="btn btn-ghost btn-sm" onClick={() => setPay(null)}>
              Cancel
            </button>
          </div>
        </div>
      )}
      {msg && (
        <div className="caption" style={{ marginTop: 8 }}>
          {msg.text}{" "}
          {msg.href && (
            <Link className="link" href={msg.href}>
              Open wallet
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
