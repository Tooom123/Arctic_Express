"use client";
/**
 * Starts a real run or autopilot session through the public API (owner: SHOW). Out of credits, the API answers
 * 402 with a CREEM checkout_url: the button turns into the same flow an agent follows — pay, then retry.
 */
import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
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

  const sz = size === "lg" ? "lg" : size === "sm" ? "sm" : "md";

  return (
    <VStack gap={2}>
      {!pay && <Button variant={primary ? "primary" : "secondary"} size={sz} label={label} onClick={go} isLoading={busy} />}
      {pay && (
        <VStack gap={2}>
          <Text type="supporting" color="secondary" hasTabularNumbers>
            402 · {typeof pay.needed === "number" ? `needs ${int(pay.needed)} credits, balance ${int(pay.balance ?? 0)}` : "not enough credits"}
          </Text>
          <HStack gap={2}>
            {pay.url && <Button size="sm" variant={pay.opened ? "secondary" : "primary"} label={pay.opened ? "Checkout opened" : "Pay with CREEM"} onClick={openCheckout} />}
            <Button size="sm" variant={pay.opened ? "primary" : "secondary"} label="Retry" onClick={go} isLoading={busy} />
            <Button size="sm" variant="ghost" label="Cancel" onClick={() => setPay(null)} />
          </HStack>
        </VStack>
      )}
      {msg && (
        <HStack gap={2} vAlign="center">
          <Text type="supporting" color="secondary">
            {msg.text}
          </Text>
          {msg.href && <Button size="sm" variant="ghost" label="Open wallet" href={msg.href} />}
        </HStack>
      )}
    </VStack>
  );
}
