"use client";
/** Starts a real run or autopilot session through the public API; shows the 402 checkout link when out of credits. */
import { useRouter } from "next/navigation";
import { useState } from "react";
import { checkoutUrlOf, startAutopilot, startRun } from "../_lib/api";

export function LaunchButton({
  what,
  benchmarkId,
  label,
  primary,
}: {
  what: "run" | "autopilot";
  benchmarkId: string;
  label: string;
  primary?: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [checkout, setCheckout] = useState<string | null>(null);

  const go = async () => {
    setBusy(true);
    setMsg(null);
    setCheckout(null);
    const r = what === "run" ? await startRun(benchmarkId) : await startAutopilot(benchmarkId, { maxIterations: 3 });
    setBusy(false);
    if (r.ok) {
      const id = "runId" in r.data ? r.data.runId : (r.data as { id: string }).id;
      router.push(what === "run" ? `/runs/${encodeURIComponent(id)}` : `/autopilot/${encodeURIComponent(id)}`);
      return;
    }
    if (r.status === 402) {
      setCheckout(checkoutUrlOf(r.body));
      setMsg("402 Payment required: not enough credits.");
    } else if (r.status === 401) setMsg("Save your API key on the Wallet page first.");
    else if (r.status === 403) setMsg("Use your own agent id (Wallet page).");
    else if (r.status === 429) setMsg("Daily cap reached.");
    else setMsg(`Could not start (${r.status ? "HTTP " + r.status : "network"}${r.error ? ": " + r.error : ""}).`);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <button className={`btn ${primary ? "primary" : ""}`} onClick={go} disabled={busy}>
        {busy ? "Starting…" : label}
      </button>
      {msg && (
        <div className="warn" style={{ fontSize: 13 }}>
          {msg}{" "}
          {checkout && (
            <a className="proven" href={checkout} style={{ fontWeight: 800 }}>
              Buy credits →
            </a>
          )}
        </div>
      )}
    </div>
  );
}
