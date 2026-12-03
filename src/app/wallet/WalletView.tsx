"use client";
/**
 * Wallet (owner: SHOW; ARCHITECTURE §12). A small state machine:
 *   checking → no key → connect
 *            → key valid → connected (balance, packs, CREEM ledger)
 *            → key refused (401/403) → connect, with an inline error
 *            → network / 5xx → connected shell with a notice and Retry
 * Every number on screen comes from the API. Nothing is sampled or generated.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Collapsible } from "@astryxdesign/core/Collapsible";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Table, pixel, proportional } from "@astryxdesign/core/Table";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import {
  type Balance,
  type PackId,
  apiFetch,
  createCheckout,
  getAgentId,
  getApiKey,
  getBalance,
  getWalletEntries,
  setAgentId,
  setApiKey,
} from "../_lib/api";
import { FinePrint, PageHeader } from "../_components/PageHeader";
import { dateTime, int } from "../_lib/format";
import { appendTx } from "../_lib/txlog";
import { PACKS, type Pack } from "./packs";

/** Type alias (not interface) so it satisfies Table's Record constraint. */
type PackRow = { [K in keyof Pack]: Pack[K] };

type Status = "checking" | "connect" | "connected" | "offline";

interface Ledger {
  side: string;
  amount: number | string;
  created_at: string;
  transaction_id?: string;
  description?: string;
}

type BalanceLive = Balance & { accountId?: string; unit?: string };

export function WalletView() {
  const [status, setStatus] = useState<Status>("checking");
  const [keyError, setKeyError] = useState<string | null>(null);
  const [offlineReason, setOfflineReason] = useState<string>("");
  const [balance, setBalance] = useState<BalanceLive | null>(null);
  const [entries, setEntries] = useState<Ledger[] | null>(null);
  const [newKey, setNewKey] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!getApiKey()) {
      setStatus("connect");
      return;
    }
    const [b, e] = await Promise.all([getBalance(), getWalletEntries()]);
    if (b.ok && typeof b.data?.balance === "number") {
      setBalance(b.data as BalanceLive);
      setEntries(e.ok ? (e.data as Ledger[]) : null);
      setKeyError(null);
      setStatus("connected");
      return;
    }
    if (b.status === 401 || b.status === 403) {
      setApiKey(null);
      setKeyError(`Key refused (HTTP ${b.status}).`);
      setStatus("connect");
      return;
    }
    setOfflineReason(b.status ? `HTTP ${b.status}` : "network error");
    setStatus("offline");
  }, []);

  // Return from CREEM checkout (?checkout=success): notice, one tx log entry, reload after 3 s.
  const handledReturn = useRef(false);
  useEffect(() => {
    void load();
    const url = new URL(window.location.href);
    if (handledReturn.current) return;
    if (url.searchParams.get("checkout") === "success" || url.searchParams.has("checkout_id")) {
      handledReturn.current = true;
      setSuccess(true);
      appendTx({ kind: "credited", note: "CREEM checkout completed" });
      url.searchParams.delete("checkout");
      url.searchParams.delete("checkout_id");
      window.history.replaceState(null, "", url.pathname + (url.search || ""));
      const t = setTimeout(() => void load(), 3000);
      return () => clearTimeout(t);
    }
  }, [load]);

  const connect = (key: string) => {
    setApiKey(key);
    setStatus("checking");
    void load();
  };

  const disconnect = () => {
    setApiKey(null);
    setBalance(null);
    setEntries(null);
    setNewKey(null);
    setKeyError(null);
    setStatus("connect");
  };

  const created = (apiKey: string, agentId: string) => {
    setApiKey(apiKey);
    if (agentId) setAgentId(agentId);
    setNewKey(apiKey);
    setStatus("checking");
    void load();
  };

  const buy = async (pack: PackId) => {
    setCheckoutError(null);
    const r = await createCheckout(pack);
    if (r.ok && r.data?.checkout_url) {
      appendTx({ kind: "checkout_opened", url: r.data.checkout_url, note: pack });
      window.location.href = r.data.checkout_url;
      return true;
    }
    if (r.status === 401 || r.status === 403) {
      disconnect();
      setKeyError(`Key refused (HTTP ${r.status}). Connect again to buy credits.`);
      return false;
    }
    setCheckoutError(`Checkout unavailable (${r.status ? `HTTP ${r.status}` : "network error"}).`);
    return false;
  };

  if (status === "checking") return <Checking />;
  if (status === "connect") return <Connect error={keyError} onConnect={connect} onCreated={created} />;

  const live = status === "connected" ? balance : null;

  return (
    <main className="shell">
      <PageHeader
        page="Wallet"
        title="Your credits"
        subtitle={`Balance, credit packs and every credit movement${balance?.accountId ? ` for ${balance.accountId}` : ""}.`}
        actions={<Button variant="ghost" label="Disconnect" onClick={disconnect} />}
      />
      <VStack gap={10}>

        {newKey && <KeyOnce apiKey={newKey} onDone={() => setNewKey(null)} />}

        {success && (
          <HStack gap={3} vAlign="center" role="status">
            <Text weight="semibold">Payment received. Credits land when CREEM confirms.</Text>
            <Button size="sm" variant="ghost" label="Dismiss" onClick={() => setSuccess(false)} />
          </HStack>
        )}

        {status === "offline" && (
          <Banner
            status="warning"
            title={`Wallet unreachable (${offlineReason}).`}
            endContent={
              <Button
                size="sm"
                label="Retry"
                onClick={() => {
                  setStatus("checking");
                  void load();
                }}
              />
            }
          />
        )}

        <section className="aura run-aura">
          <div className="glass run-glass">
            <VStack gap={1}>
              <HStack gap={3} vAlign="end">
                {live ? (
                  <Text type="display-1" hasTabularNumbers>
                    {int(live.balance)}
                  </Text>
                ) : (
                  <Skeleton width={220} height={64} />
                )}
                <Text type="large" color="secondary">
                  credits
                </Text>
              </HStack>
              <Text color="secondary" hasTabularNumbers>
                {live ? `Spent today ${int(live.dailySpent)} / ${int(live.dailyCap)}` : " "}
              </Text>
            </VStack>
          </div>
        </section>

        <VStack gap={3}>
          <Heading level={2}>Add credits</Heading>
          <Table<PackRow>
            data={PACKS}
            idKey="id"
            columns={[
              { key: "name", header: "Pack", width: proportional(1), renderCell: (p) => <Text weight="semibold">{p.name}</Text> },
              {
                key: "price",
                header: "Price",
                width: pixel(180),
                renderCell: (p) => (
                  <Text hasTabularNumbers>
                    {p.price} <Text color="secondary">{p.cadence}</Text>
                  </Text>
                ),
              },
              {
                key: "id",
                header: "",
                width: pixel(160),
                align: "end",
                renderCell: (p) => <BuyButton pack={p} onBuy={buy} disabled={status !== "connected"} />,
              },
            ]}
          />
          <Text type="supporting" color="secondary">
            Test card <span className="num">4111 1111 1111 1111</span>
          </Text>
          {checkoutError && (
            <Text type="supporting" role="alert">
              {checkoutError}
            </Text>
          )}
        </VStack>

        <VStack gap={3}>
          <Heading level={2}>Transactions</Heading>
          <Transactions entries={status === "connected" ? entries : null} loading={status !== "connected"} />
        </VStack>

        <Advanced />
      </VStack>

      <FinePrint title="How credits work">
        <p>Payments by CREEM in test mode: no real card is charged. A purchase does not credit the wallet by itself; credits land when CREEM confirms the payment to our server.</p>
        <p>A run reserves its credits up front and gives back what it does not use when it ends. Spending is capped per day.</p>
      </FinePrint>
    </main>
  );
}

// ---------- States ----------

function Checking() {
  return (
    <main className="shell" aria-busy="true">
      <VStack gap={8}>
        <Skeleton width={160} height={40} />
        <Skeleton height={200} />
      </VStack>
    </main>
  );
}

function Connect({
  error,
  onConnect,
  onCreated,
}: {
  error: string | null;
  onConnect: (key: string) => void;
  onCreated: (apiKey: string, agentId: string) => void;
}) {
  const [key, setKey] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const create = async () => {
    setCreating(true);
    setCreateError(null);
    const r = await apiFetch<{ accountId: string; apiKey: string; agentId: string; balance: number }>("/api/v1/accounts", {
      method: "POST",
      body: JSON.stringify({ kind: "human" }),
    });
    setCreating(false);
    if (r.ok && r.data?.apiKey) return onCreated(r.data.apiKey, r.data.agentId);
    setCreateError(
      r.status === 429
        ? "Too many test accounts from this network. Try later."
        : `Could not create an account (${r.status ? `HTTP ${r.status}` : "network error"}).`,
    );
  };

  const submit = () => {
    if (key.trim()) onConnect(key.trim());
  };

  return (
    <main className="shell">
      <PageHeader
        page="Wallet"
        title="Connect your wallet"
        subtitle={
          <>
            Paste your <span className="mono">hs_</span> API key, or create a test account; the key stays in this browser.
          </>
        }
      />
      <VStack>
        <VStack gap={6} maxWidth={420} width="100%">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
          >
            <VStack gap={3}>
              <TextInput
                type="password"
                label="API key"
                placeholder="hs_…"
                value={key}
                onChange={(v) => setKey(v)}
                onEnter={submit}
                autoComplete="off"
                hasSpellCheck={false}
                status={error ? { type: "error", message: error } : undefined}
              />
              <Button type="submit" variant="primary" label="Connect" isDisabled={!key.trim()} />
            </VStack>
          </form>
          <VStack gap={2}>
            <Button variant="ghost" label="Create a test account" onClick={create} isLoading={creating} />
            {createError && (
              <Text type="supporting" role="alert">
                {createError}
              </Text>
            )}
          </VStack>
        </VStack>
      </VStack>
    </main>
  );
}

function KeyOnce({ apiKey, onDone }: { apiKey: string; onDone: () => void }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(apiKey);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* ignore */
    }
  };
  return (
    <HStack gap={2} vAlign="end" wrap="wrap">
      <TextInput
        label="Your API key, shown once"
        value={apiKey}
        isReadOnly
        width={480}
        containerClassName="mono"
      />
      <Button label={copied ? "Copied" : "Copy"} onClick={copy} />
      <Button variant="ghost" label="Done" onClick={onDone} />
    </HStack>
  );
}

function BuyButton({ pack, onBuy, disabled }: { pack: Pack; onBuy: (id: PackId) => Promise<boolean>; disabled: boolean }) {
  const [busy, setBusy] = useState(false);
  return (
    <Button
      size="sm"
      variant={pack.featured ? "primary" : "secondary"}
      label={pack.id === "fund_monthly" ? "Subscribe" : "Buy"}
      isDisabled={disabled}
      isLoading={busy}
      onClick={async () => {
        setBusy(true);
        const navigating = await onBuy(pack.id);
        if (!navigating) setBusy(false);
      }}
    />
  );
}

type LedgerRow = { id: string; date: string; entry: string; amount: string };

function Transactions({ entries, loading }: { entries: Ledger[] | null; loading: boolean }) {
  if (loading) {
    return (
      <VStack gap={3}>
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} height={20} index={i} />
        ))}
      </VStack>
    );
  }
  if (!entries) return <EmptyState isCompact title="Ledger unavailable" />;
  const rows: LedgerRow[] = [...entries]
    .sort((a, b) => (a.created_at < b.created_at ? 1 : a.created_at > b.created_at ? -1 : 0))
    .slice(0, 50)
    .map((e, i) => {
      const credit = e.side === "credit";
      return {
        id: e.transaction_id ?? `${e.created_at}-${i}`,
        date: dateTime(e.created_at),
        entry: e.description ?? (credit ? "Credits added" : "Credits spent"),
        amount: `${credit ? "+" : "−"}${int(Math.abs(Number(e.amount) || 0))}`,
      };
    });
  return (
    <Table<LedgerRow>
      data={rows}
      idKey="id"
      columns={[
        { key: "date", header: "Date", width: pixel(180), renderCell: (r) => <Text color="secondary" hasTabularNumbers>{r.date}</Text> },
        { key: "entry", header: "Entry", width: proportional(1) },
        {
          key: "amount",
          header: "Credits",
          width: pixel(120),
          align: "end",
          renderCell: (r) => (
            <Text weight="semibold" hasTabularNumbers>
              {r.amount}
            </Text>
          ),
        },
      ]}
      emptyState={<EmptyState isCompact title="No transactions yet" />}
    />
  );
}

function Advanced() {
  const [agent, setAgent] = useState("");
  useEffect(() => {
    const a = getAgentId();
    setAgent(a === "demo" ? "" : a);
  }, []);
  return (
    <Collapsible trigger={<Text color="secondary">Advanced</Text>} defaultIsOpen={false}>
      <VStack maxWidth={420} paddingBlock={3}>
        <TextInput
          label="Hosted agent id"
          placeholder="demo"
          value={agent}
          onChange={(v) => {
            setAgent(v);
            setAgentId(v);
          }}
          hasSpellCheck={false}
        />
      </VStack>
    </Collapsible>
  );
}
