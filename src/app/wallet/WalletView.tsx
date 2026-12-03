"use client";
/**
 * Wallet (owner: SHOW; ARCHITECTURE §12). A small state machine:
 *   checking → no key → buy first (packs; one click creates a test account, then opens CREEM) or connect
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
import { ShaderBackground } from "../_components/ShaderBackground";
import { PACKS, type Pack } from "./packs";
import s from "./wallet.module.css";

/** The one-time packs shown as tiles (the monthly Fund lives on Pricing). */
const ONE_TIME = PACKS.filter((p) => p.cadence === "one-time");

type Status = "checking" | "connect" | "connected" | "offline";

interface Ledger {
  side: string;
  amount: number | string;
  created_at: string;
  transaction_id?: string;
  description?: string;
  reference?: string;
}

type BalanceLive = Balance & { accountId?: string; unit?: string };

/** Set before leaving for CREEM with a freshly created account, so the key is shown once on return. */
const NEW_KEY_FLAG = "hindsight_show_new_key";

export function WalletView() {
  const [status, setStatus] = useState<Status>("checking");
  const [keyError, setKeyError] = useState<string | null>(null);
  const [offlineReason, setOfflineReason] = useState<string>("");
  const [balance, setBalance] = useState<BalanceLive | null>(null);
  const [entries, setEntries] = useState<Ledger[] | null>(null);
  const [newKey, setNewKey] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [haveKey, setHaveKey] = useState(false);
  const [added, setAdded] = useState<number | null>(null);
  const [polling, setPolling] = useState(false);

  const load = useCallback(async (): Promise<number | null> => {
    if (!getApiKey()) {
      setStatus("connect");
      return null;
    }
    const [b, e] = await Promise.all([getBalance(), getWalletEntries()]);
    if (b.ok && typeof b.data?.balance === "number") {
      setBalance(b.data as BalanceLive);
      setEntries(e.ok ? (e.data as Ledger[]) : null);
      setKeyError(null);
      setStatus("connected");
      return b.data.balance;
    }
    if (b.status === 401 || b.status === 403) {
      setApiKey(null);
      setKeyError(`Key refused (HTTP ${b.status}).`);
      setStatus("connect");
      return null;
    }
    setOfflineReason(b.status ? `HTTP ${b.status}` : "network error");
    setStatus("offline");
    return null;
  }, []);

  // Return from CREEM checkout (?checkout=success): notice, one tx log entry, then poll the balance every 2 s
  // (up to 30 s) until the webhook has credited it, and say how many credits landed.
  const handledReturn = useRef(false);
  useEffect(() => {
    const first = load();
    const url = new URL(window.location.href);
    if (handledReturn.current) return;
    if (url.searchParams.get("checkout") === "success" || url.searchParams.has("checkout_id")) {
      handledReturn.current = true;
      setSuccess(true);
      appendTx({ kind: "credited", note: "CREEM checkout completed" });
      url.searchParams.delete("checkout");
      url.searchParams.delete("checkout_id");
      window.history.replaceState(null, "", url.pathname + (url.search || ""));
      try {
        if (window.sessionStorage.getItem(NEW_KEY_FLAG)) {
          window.sessionStorage.removeItem(NEW_KEY_FLAG);
          setNewKey(getApiKey());
        }
      } catch {
        /* storage unavailable */
      }
      let stopped = false;
      let timer: ReturnType<typeof setTimeout> | undefined;
      setPolling(true);
      void first.then((start) => {
        let tries = 0;
        const poll = async () => {
          if (stopped) return;
          const now = await load();
          if (start !== null && now !== null && now > start) {
            setPolling(false);
            return setAdded(now - start);
          }
          if (++tries < 15) timer = setTimeout(poll, 2000);
          else setPolling(false);
        };
        timer = setTimeout(poll, 2000);
      });
      return () => {
        stopped = true;
        if (timer) clearTimeout(timer);
      };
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

  const created = (apiKey: string, agentId: string, why?: string) => {
    setApiKey(apiKey);
    if (why) setCheckoutError(why);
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
  if (status === "connect")
    return haveKey || keyError ? (
      <Connect error={keyError} onConnect={connect} onCreated={created} onBack={() => setHaveKey(false)} />
    ) : (
      <BuyFirst onHaveKey={() => setHaveKey(true)} onCreated={created} />
    );

  const live = status === "connected" ? balance : null;

  return (
    <main className="shell">
      <PageHeader
        page="Wallet"
        title="Your credits"
        subtitle="What you have, how to add more, and where it went."
      />
      <VStack gap={10}>

        {newKey && <KeyOnce apiKey={newKey} onDone={() => setNewKey(null)} />}

        {success && (
          <HStack gap={3} vAlign="center" role="status">
            <Text weight="semibold">
              {added !== null
                ? `Payment confirmed: +${int(added)} credits.`
                : polling
                  ? "Payment received. Waiting for CREEM to confirm…"
                  : "Payment received. Credits land when CREEM confirms."}
            </Text>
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

        <section className={s.balance} aria-label="Balance">
          {live ? (
            <span className={s.figure}>{int(live.balance)}</span>
          ) : (
            <Skeleton width={220} height={96} />
          )}
          <span className={s.unit}>credits</span>
          <span className={s.cap}>{live ? `Spent today ${int(live.dailySpent)} of ${int(live.dailyCap)} (daily limit)` : "\u00a0"}</span>
        </section>

        <VStack gap={4}>
          <div className={s.center}>
            <Heading level={2}>Add credits</Heading>
          </div>
          <PackTiles onBuy={buy} disabled={status !== "connected"} />
          <div className={s.center}>
            <Text type="supporting" color="secondary">
              CREEM test mode, no real charge. Test card <span className="num">4111 1111 1111 1111</span>, any future date, any CVC.
            </Text>
          </div>
          {checkoutError && (
            <div className={s.center}>
              <Text type="supporting" role="alert">
                {checkoutError}
              </Text>
            </div>
          )}
        </VStack>

        <VStack gap={3} className={s.narrow}>
          <Heading level={2}>Recent activity</Heading>
          <Transactions entries={status === "connected" ? entries : null} loading={status !== "connected"} />
        </VStack>

        <div className={s.narrow}>
          <Developer onDisconnect={disconnect} />
        </div>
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
  onBack,
}: {
  error: string | null;
  onConnect: (key: string) => void;
  onCreated: (apiKey: string, agentId: string) => void;
  onBack: () => void;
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
            <Button variant="ghost" label="Back to credit packs" onClick={onBack} />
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

/** First visit, no key: the packs, one click each. Creates a test account (key kept in this browser), then opens CREEM. */
function BuyFirst({
  onHaveKey,
  onCreated,
}: {
  onHaveKey: () => void;
  onCreated: (apiKey: string, agentId: string, why?: string) => void;
}) {
  const [busy, setBusy] = useState<PackId | null>(null);
  const [error, setError] = useState<string | null>(null);

  const buy = async (pack: PackId) => {
    setBusy(pack);
    setError(null);
    const a = await apiFetch<{ accountId: string; apiKey: string; agentId: string; balance: number }>("/api/v1/accounts", {
      method: "POST",
      body: JSON.stringify({ kind: "human" }),
    });
    if (!a.ok || !a.data?.apiKey) {
      setBusy(null);
      setError(
        a.status === 429
          ? "Too many test accounts from this network. Try later."
          : `Could not create an account (${a.status ? `HTTP ${a.status}` : "network error"}).`,
      );
      return;
    }
    setApiKey(a.data.apiKey);
    if (a.data.agentId) setAgentId(a.data.agentId);
    const r = await createCheckout(pack);
    if (r.ok && r.data?.checkout_url) {
      try {
        window.sessionStorage.setItem(NEW_KEY_FLAG, "1");
      } catch {
        /* storage unavailable */
      }
      appendTx({ kind: "checkout_opened", url: r.data.checkout_url, note: pack });
      window.location.href = r.data.checkout_url;
      return;
    }
    // The account exists: land in the wallet with its key shown once, and say why checkout did not open.
    setBusy(null);
    onCreated(a.data.apiKey, a.data.agentId, `Account created, but checkout did not open (${r.status ? `HTTP ${r.status}` : "network error"}).`);
  };

  return (
    <main className="shell">
      <PageHeader
        page="Wallet"
        title="Buy credits"
        subtitle="Pick a pack: we open a test account in this browser and take you to the CREEM checkout."
      />
      <VStack gap={6}>
        <div className={s.plans}>
          {ONE_TIME.map((p, i) => (
            <PackTile
              key={p.id}
              pack={p}
              seed={i + 1}
              busy={busy === p.id}
              disabled={busy !== null && busy !== p.id}
              onClick={() => void buy(p.id)}
            />
          ))}
        </div>
        <div className={s.center}>
          <Text type="supporting" color="secondary">
            CREEM test mode, no real charge. Test card <span className="num">4111 1111 1111 1111</span>, any future date, any CVC.
          </Text>
        </div>
        {error && (
          <div className={s.center}>
            <Text type="supporting" role="alert">
              {error}
            </Text>
          </div>
        )}
        <div className={s.center}>
          <Button variant="ghost" label="I already have a key" onClick={onHaveKey} />
        </div>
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

/** One pack as a tile, the same look as Pricing: the featured pack in an aura + glass card, the other on a wave field. */
function PackTile({
  pack,
  seed,
  busy,
  disabled,
  onClick,
}: {
  pack: Pack;
  seed: number;
  busy: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  const card = (
    <div className={pack.featured ? `glass ${s.plan}` : s.plan}>
      <VStack gap={1}>
        <Text weight="semibold">{pack.name}</Text>
        <Text type="supporting" color="secondary">
          One-time pack
        </Text>
      </VStack>
      <HStack gap={2} vAlign="end">
        <Text type="display-2" hasTabularNumbers>
          {pack.price}
        </Text>
        <Text color="secondary">once</Text>
      </HStack>
      <Text color="secondary" className={s.grow}>
        {pack.note}
      </Text>
      <Button
        variant={pack.featured ? "primary" : "secondary"}
        label="Buy credits"
        isLoading={busy}
        isDisabled={disabled}
        onClick={onClick}
      />
    </div>
  );
  return pack.featured ? (
    <div className={`aura ${s.featured}`}>{card}</div>
  ) : (
    <div className={s.plain}>
      <ShaderBackground variant="tile" seed={seed} />
      {card}
    </div>
  );
}

function PackTiles({ onBuy, disabled }: { onBuy: (id: PackId) => Promise<boolean>; disabled: boolean }) {
  const [busy, setBusy] = useState<PackId | null>(null);
  return (
    <div className={s.plans}>
      {ONE_TIME.map((p, i) => (
        <PackTile
          key={p.id}
          pack={p}
          seed={i + 1}
          busy={busy === p.id}
          disabled={disabled || (busy !== null && busy !== p.id)}
          onClick={async () => {
            setBusy(p.id);
            const navigating = await onBuy(p.id);
            if (!navigating) setBusy(null);
          }}
        />
      ))}
    </div>
  );
}

const PACK_SIZES = new Set(PACKS.map((p) => p.credits));

/** Turns "run_abc_trend-sources-quick" or "trend_sources_quick" into "Trend Sources Quick" (ids dropped). */
function plainName(raw: string): string {
  const words = raw
    .split(/[^A-Za-z0-9]+/)
    .filter((w) => w && !/\d/.test(w) && !/^(run|reserve|refund|cca|cct|cce|acc|tx)$/i.test(w));
  return words.map((w) => w[0].toUpperCase() + w.slice(1).toLowerCase()).join(" ");
}

/**
 * A plain label for one ledger entry. The CREEM ledger may carry a description/reference
 * (welcome:<id>, run:<id>:reserve, run:<id>:refund); when it does not, the label is inferred
 * from the side and amount. Never shows an id.
 */
function labelFor(e: Ledger, isOldestCredit: boolean): string {
  const raw = (e.description ?? e.reference ?? "").trim();
  const amount = Math.abs(Number(e.amount) || 0);
  const credit = e.side === "credit";
  const low = raw.toLowerCase();
  if (low.startsWith("welcome")) return "Welcome credits";
  if (/refund|revers/.test(low)) return "Refund: unplayed steps";
  if (/reserve|^run/.test(low)) {
    const name = plainName(raw.replace(/:(reserve|refund)$/i, ""));
    return name ? `Run: ${name}` : "Run";
  }
  if (/checkout|pack|credits_|fund/.test(low)) return `Bought ${int(amount)} credits`;
  if (!credit) return "Run";
  if (isOldestCredit && !PACK_SIZES.has(amount)) return "Welcome credits";
  if (PACK_SIZES.has(amount)) return `Bought ${int(amount)} credits`;
  return "Refund: unplayed steps";
}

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
  if (!entries) return <EmptyState isCompact title="Activity unavailable right now" />;
  if (entries.length === 0) return <EmptyState isCompact title="Nothing yet" />;
  const sorted = [...entries].sort((a, b) => (a.created_at < b.created_at ? 1 : a.created_at > b.created_at ? -1 : 0));
  const oldestCredit = [...sorted].reverse().find((e) => e.side === "credit");
  return (
    <ul className={s.list}>
      {sorted.slice(0, 50).map((e, i) => {
        const credit = e.side === "credit";
        return (
          <li key={`${e.created_at}-${i}`} className={s.row}>
            <span className={s.date}>{dateTime(e.created_at)}</span>
            <Text>{labelFor(e, e === oldestCredit)}</Text>
            <span className={s.amount}>
              {credit ? "+" : "\u2212"}
              {int(Math.abs(Number(e.amount) || 0))}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** Developer details, collapsed: the API key (masked, reveal/copy), the hosted agent id, Disconnect. */
function Developer({ onDisconnect }: { onDisconnect: () => void }) {
  const [agent, setAgent] = useState("");
  const [key, setKey] = useState("");
  const [shown, setShown] = useState(false);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    const a = getAgentId();
    setAgent(a === "demo" ? "" : a);
    setKey(getApiKey() ?? "");
  }, []);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(key);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* ignore */
    }
  };
  const masked = key ? `${key.slice(0, 3)}${"\u2022".repeat(16)}${key.slice(-4)}` : "";
  return (
    <Collapsible trigger={<Text color="secondary">Developer</Text>} defaultIsOpen={false}>
      <VStack gap={4} maxWidth={520} paddingBlock={3}>
        <HStack gap={2} vAlign="end" wrap="wrap">
          <TextInput label="API key" value={shown ? key : masked} isReadOnly width={340} containerClassName="mono" />
          <Button size="sm" variant="ghost" label={shown ? "Hide" : "Reveal"} onClick={() => setShown((v) => !v)} />
          <Button size="sm" label={copied ? "Copied" : "Copy"} onClick={copy} />
        </HStack>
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
        <div>
          <Button variant="ghost" label="Disconnect this browser" onClick={onDisconnect} />
        </div>
      </VStack>
    </Collapsible>
  );
}
