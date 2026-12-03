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
import { dateTime, int } from "../_lib/format";
import { appendTx } from "../_lib/txlog";
import { PACKS } from "./packs";
import "./wallet.css";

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
      setKeyError(`This key was refused (HTTP ${b.status}). Check it and try again.`);
      setStatus("connect");
      return;
    }
    setOfflineReason(b.status ? `HTTP ${b.status}` : "network error");
    setStatus("offline");
  }, []);

  // Return from CREEM checkout (?checkout=success): calm notice, one tx log entry, reload after 3 s.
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
      setKeyError(`This key was refused (HTTP ${r.status}). Connect again to buy credits.`);
      return false;
    }
    setCheckoutError(`Checkout is unavailable right now (${r.status ? `HTTP ${r.status}` : "network error"}). Try again in a moment.`);
    return false;
  };

  if (status === "checking") return <Checking />;
  if (status === "connect") return <Connect error={keyError} onConnect={connect} onCreated={created} />;

  return (
    <main className="page wallet fade-in">
      <header className="wallet-head">
        <div className="stack" style={{ gap: 4 }}>
          <h1 className="page-title">Wallet</h1>
          <p className="caption">
            {balance?.accountId ? (
              <>
                Account <span className="num">{balance.accountId}</span> · CREEM test mode
              </>
            ) : (
              "CREEM test mode"
            )}
          </p>
        </div>
        <div className="spacer" />
        <button className="btn btn-ghost btn-sm" onClick={disconnect}>
          Disconnect
        </button>
      </header>

      {newKey && <KeyOnce apiKey={newKey} onDone={() => setNewKey(null)} />}

      {success && (
        <div className="notice fade-in" role="status">
          <span>
            <b>Payment received.</b> Credits land when the CREEM webhook is processed. This page refreshes your
            balance on its own.
          </span>
          <span className="spacer" />
          <button className="btn btn-ghost btn-sm" onClick={() => setSuccess(false)}>
            Dismiss
          </button>
        </div>
      )}

      {status === "offline" && (
        <div className="notice fade-in" role="status">
          <span>Your wallet could not be reached ({offlineReason}). Your key is saved; try again in a moment.</span>
          <span className="spacer" />
          <button
            className="btn btn-sm"
            onClick={() => {
              setStatus("checking");
              void load();
            }}
          >
            Retry
          </button>
        </div>
      )}

      <BalanceCard balance={status === "connected" ? balance : null} />

      <section className="wallet-section">
        <div className="wallet-sub">
          <h2>Add credits</h2>
          <p className="caption">
            Paid with CREEM in test mode: card <span className="num">4111 1111 1111 1111</span>, any future date, any CVC.
          </p>
        </div>
        <div className="packs-grid">
          {PACKS.map((p) => (
            <PackCard key={p.id} pack={p} onBuy={buy} disabled={status !== "connected"} />
          ))}
        </div>
        {checkoutError && (
          <p className="caption wallet-error" role="alert">
            {checkoutError}
          </p>
        )}
      </section>

      <section className="wallet-section">
        <div className="wallet-sub">
          <h2>Transactions</h2>
          <p className="caption">The CREEM credit ledger of this account, newest first.</p>
        </div>
        <Transactions entries={status === "connected" ? entries : null} loading={status !== "connected"} />
      </section>

      <Advanced />
    </main>
  );
}

// ---------- States ----------

function Checking() {
  return (
    <main className="page wallet" aria-busy="true">
      <div className="skeleton" style={{ width: 160, height: 40, marginBottom: 40 }} />
      <div className="skeleton" style={{ height: 200, borderRadius: 20 }} />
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
        ? "Too many test accounts from this network in the last hour."
        : `Could not create an account (${r.status ? `HTTP ${r.status}` : "network error"}).`,
    );
  };

  return (
    <main className="page wallet-connect fade-in">
      <div className="card connect-card">
        <div className="stack" style={{ gap: 8 }}>
          <h1>Connect your wallet</h1>
          <p className="muted">
            Humans and agents use the same <span className="num">hs_…</span> key, sent as{" "}
            <code>Authorization: Bearer</code>. It stays in this browser.
          </p>
        </div>

        <form
          className="stack connect-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (key.trim()) onConnect(key.trim());
          }}
        >
          <label htmlFor="hs-key" className="field-label">
            API key
          </label>
          <div className="row" style={{ gap: 8 }}>
            <input
              id="hs-key"
              className="input"
              type="password"
              autoComplete="off"
              spellCheck={false}
              placeholder="hs_…"
              value={key}
              aria-invalid={!!error}
              aria-describedby={error ? "hs-key-error" : undefined}
              onChange={(e) => setKey(e.target.value)}
            />
            <button className="btn btn-ink" type="submit" disabled={!key.trim()} style={{ height: 44 }}>
              Connect
            </button>
          </div>
          {error && (
            <p id="hs-key-error" className="caption wallet-error" role="alert">
              {error}
            </p>
          )}
        </form>

        <div className="or" aria-hidden="true">
          <span>or</span>
        </div>

        <div className="stack" style={{ gap: 8 }}>
          <button className="btn" onClick={create} disabled={creating} style={{ height: 44 }}>
            {creating ? "Creating account…" : "Create a test account"}
          </button>
          <p className="caption" style={{ textAlign: "center" }}>
            A real CREEM test-mode wallet and a hosted agent, created in one call.
          </p>
          {createError && (
            <p className="caption wallet-error" role="alert" style={{ textAlign: "center" }}>
              {createError}
            </p>
          )}
        </div>
      </div>

      <div className="agent-note">
        <p className="small">
          <b>Agents do the same.</b> <span className="muted">Out of credits, every paid call answers</span>{" "}
          <code>402</code> <span className="muted">with a</span> <code>checkout_url</code>
          <span className="muted">: the agent pays, then retries the call.</span>
        </p>
      </div>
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
    <div className="card-flat key-once fade-in">
      <div className="stack" style={{ gap: 4 }}>
        <b>Your API key</b>
        <p className="caption">Shown once. Save it now: it is the only way to reconnect this wallet or give it to an agent.</p>
      </div>
      <div className="row" style={{ gap: 8 }}>
        <input className="input key-field" readOnly value={apiKey} onFocus={(e) => e.currentTarget.select()} aria-label="API key" />
        <button className="btn" onClick={copy} style={{ height: 44, minWidth: 88 }}>
          {copied ? "Copied" : "Copy"}
        </button>
        <button className="btn btn-ghost" onClick={onDone} style={{ height: 44 }}>
          Done
        </button>
      </div>
    </div>
  );
}

function BalanceCard({ balance }: { balance: BalanceLive | null }) {
  const capPct = balance && balance.dailyCap ? Math.min(100, (balance.dailySpent / balance.dailyCap) * 100) : 0;
  return (
    <section className="card balance-card">
      <div className="stat lg">
        <span className="label">Balance</span>
        {balance ? (
          <span className="value num">
            {int(balance.balance)} <span className="unit">credits</span>
          </span>
        ) : (
          <span className="skeleton" style={{ width: 220, height: 52 }} />
        )}
        <span className="sub">A run costs steps × items × credits per item. 100 credits cover about three Mini runs.</span>
      </div>
      <div className="cap">
        <div className="row" style={{ gap: 8 }}>
          <span className="small muted">Spent today</span>
          <span className="spacer" />
          {balance ? (
            <span className="small num">
              <b>{int(balance.dailySpent)}</b> <span className="faint">of {int(balance.dailyCap)}</span>
            </span>
          ) : (
            <span className="skeleton" style={{ width: 72, height: 16 }} />
          )}
        </div>
        <div
          className="meter"
          role="progressbar"
          aria-label="Spent today against the daily cap"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(capPct)}
        >
          <span style={{ width: `${capPct}%` }} />
        </div>
        <p className="caption">Daily cap. Beyond it, paid calls answer 429 until tomorrow.</p>
      </div>
    </section>
  );
}

function PackCard({
  pack,
  onBuy,
  disabled,
}: {
  pack: (typeof PACKS)[number];
  onBuy: (id: PackId) => Promise<boolean>;
  disabled: boolean;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <div className={`pack ${pack.featured ? "card featured" : "card-flat"}`}>
      <div className="row" style={{ gap: 8 }}>
        <h3>{pack.name}</h3>
        {pack.featured && <span className="badge badge-outline">Recommended</span>}
      </div>
      <div className="price">
        <span className="num">{pack.price}</span> <span className="faint">{pack.cadence}</span>
      </div>
      <p className="small muted pack-note">{pack.note}</p>
      <button
        className={`btn ${pack.featured ? "btn-primary" : ""}`}
        disabled={disabled || busy}
        onClick={async () => {
          setBusy(true);
          const navigating = await onBuy(pack.id);
          if (!navigating) setBusy(false);
        }}
      >
        {busy ? "Opening checkout…" : pack.id === "fund_monthly" ? "Subscribe" : "Buy credits"}
      </button>
    </div>
  );
}

function Transactions({ entries, loading }: { entries: Ledger[] | null; loading: boolean }) {
  if (loading) {
    return (
      <div className="card-flat" style={{ padding: 24 }}>
        {[0, 1, 2].map((i) => (
          <div key={i} className="skeleton" style={{ height: 20, marginBottom: i < 2 ? 20 : 0 }} />
        ))}
      </div>
    );
  }
  if (!entries) {
    return (
      <div className="empty">
        <h3>Transactions unavailable</h3>
        <p>The CREEM ledger did not answer. Your balance above is current.</p>
      </div>
    );
  }
  if (!entries.length) {
    return (
      <div className="empty">
        <h3>No transactions yet</h3>
        <p>Credits you buy and spend on runs appear here, straight from the CREEM ledger.</p>
      </div>
    );
  }
  const rows = [...entries].sort((a, b) => (a.created_at < b.created_at ? 1 : a.created_at > b.created_at ? -1 : 0)).slice(0, 50);
  return (
    <div className="card-flat ledger">
      <table className="table">
        <thead>
          <tr>
            <th>Date</th>
            <th>Description</th>
            <th className="r">Credits</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((e, i) => {
            const credit = e.side === "credit";
            const amount = Math.abs(Number(e.amount) || 0);
            return (
              <tr key={e.transaction_id ?? `${e.created_at}-${i}`}>
                <td className="num muted nowrap">{dateTime(e.created_at)}</td>
                <td>
                  {e.description ?? (credit ? "Credits added" : "Credits spent")}
                  {e.transaction_id && <span className="caption tx-id"> {e.transaction_id}</span>}
                </td>
                <td className="r num amount">
                  {credit ? "+" : "−"}
                  {int(amount)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function Advanced() {
  const [agent, setAgent] = useState("");
  useEffect(() => {
    const a = getAgentId();
    setAgent(a === "demo" ? "" : a);
  }, []);
  return (
    <details className="advanced">
      <summary>Advanced</summary>
      <div className="advanced-body">
        <label htmlFor="hs-agent" className="field-label">
          Hosted agent id
        </label>
        <input
          id="hs-agent"
          className="input"
          placeholder="demo"
          spellCheck={false}
          value={agent}
          onChange={(e) => setAgent(e.target.value)}
          onBlur={() => setAgentId(agent)}
        />
        <p className="caption">The agent that runs when you launch from this browser. Empty means the demo agent.</p>
      </div>
    </details>
  );
}
