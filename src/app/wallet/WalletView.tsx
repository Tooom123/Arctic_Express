"use client";
/** Wallet (ARCHITECTURE §12, priority 5): balance, recent credit entries, buy credits through CREEM checkout. */
import { useCallback, useEffect, useState } from "react";
import { SourceBadge } from "../_components/SourceBadge";
import { PACKS, SAMPLE_BALANCE, SAMPLE_ENTRIES } from "../_fixtures/wallet";
import {
  type Balance,
  type PackId,
  type WalletEntry,
  createCheckout,
  getAgentId,
  getApiKey,
  getBalance,
  getWalletEntries,
  setAgentId,
  setApiKey,
} from "../_lib/api";
import { dateTime, int } from "../_lib/format";
import type { DataSource } from "../_lib/useRunStream";

export function WalletView() {
  const [keyInput, setKeyInput] = useState("");
  const [hasKey, setHasKey] = useState(false);
  const [source, setSource] = useState<DataSource>("loading");
  const [balance, setBalance] = useState<Balance | null>(null);
  const [entries, setEntries] = useState<WalletEntry[]>([]);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState<PackId | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [agentInput, setAgentInput] = useState("");
  useEffect(() => {
    const a = getAgentId();
    setAgentInput(a === "demo" ? "" : a);
  }, []);

  const load = useCallback(async () => {
    const k = getApiKey();
    setHasKey(!!k);
    const [b, e] = await Promise.all([getBalance(), getWalletEntries()]);
    if (b.ok && typeof b.data?.balance === "number") {
      setBalance(b.data);
      setEntries(e.ok ? e.data : []);
      setSource("live");
      setNote(null);
    } else {
      setBalance(SAMPLE_BALANCE);
      setEntries(SAMPLE_ENTRIES);
      setSource("sample");
      setNote(
        b.status === 401 || b.status === 403
          ? "The API refused the key (HTTP " + b.status + "): paste a valid hs_… key."
          : !k
            ? "No API key saved: paste your hs_… key to see your real balance."
            : `Balance unavailable (${b.status ? "HTTP " + b.status : "network"}): showing sample data.`,
      );
    }
  }, []);

  useEffect(() => {
    void load();
    const q = new URLSearchParams(window.location.search);
    if (q.get("checkout") === "success" || q.has("checkout_id")) {
      setBanner("Payment received. Credits land as soon as the CREEM webhook is processed.");
      const t = setTimeout(() => void load(), 3000);
      return () => clearTimeout(t);
    }
  }, [load]);

  const saveKey = () => {
    setApiKey(keyInput);
    setKeyInput("");
    void load();
  };
  const forget = () => {
    setApiKey(null);
    void load();
  };

  const buy = async (pack: PackId) => {
    setBusy(pack);
    const r = await createCheckout(pack);
    setBusy(null);
    if (r.ok && r.data?.checkout_url) {
      window.location.href = r.data.checkout_url;
      return;
    }
    setBanner(
      r.status === 401
        ? "Checkout needs an API key: paste your hs_… key first."
        : `Checkout unavailable (${r.status ? "HTTP " + r.status : "network"}${r.error ? ": " + r.error : ""}).`,
    );
  };

  const b = balance ?? SAMPLE_BALANCE;
  const capPct = b.dailyCap ? Math.min(100, (b.dailySpent / b.dailyCap) * 100) : 0;

  return (
    <main className="page">
      <div className="run-head">
        <div>
          <div className="eyebrow">Wallet · credits are the currency of every run</div>
          <h1>Credits</h1>
        </div>
        <div className="spacer" />
        <SourceBadge source={source} what="this wallet" />
      </div>

      {banner && (
        <div className="card fade-in" style={{ marginBottom: 18, borderColor: "var(--proven)" }}>
          {banner}
        </div>
      )}

      <section className="grid" style={{ gridTemplateColumns: "minmax(0,1fr) minmax(0,1.3fr)", marginBottom: 18 }}>
        <div className="card">
          <div className="card-title">Balance</div>
          <div className="huge num proven">{int(b.balance)}</div>
          <div className="muted" style={{ marginBottom: 18 }}>
            credits · 1 step × 1 item costs 1 to 3 credits
          </div>
          <div className="row" style={{ fontSize: 14 }}>
            <span className="muted">Spent today</span>
            <span className="spacer" />
            <b className="num">
              {int(b.dailySpent)} / {int(b.dailyCap)}
            </b>
          </div>
          <div className="bar" style={{ marginTop: 6 }}>
            <span style={{ width: `${capPct}%`, background: capPct > 85 ? "var(--future)" : "var(--warn)" }} />
          </div>
          <div className="faint" style={{ fontSize: 12, marginTop: 6 }}>
            Daily cap: beyond it, runs answer 429 daily_cap_reached.
          </div>
        </div>
        <div className="card">
          <div className="card-title">API key</div>
          <div className="muted" style={{ fontSize: 14, marginBottom: 10 }}>
            Humans and agents use the same key (<code>Authorization: Bearer hs_…</code>). It stays in this browser
            only.
          </div>
          <div className="row">
            <input
              className="input"
              type="password"
              placeholder={hasKey ? "key saved: paste another to replace it" : "hs_…"}
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && keyInput && saveKey()}
            />
            <button className="btn primary" onClick={saveKey} disabled={!keyInput}>
              Save
            </button>
            {hasKey && (
              <button className="btn" onClick={forget}>
                Forget
              </button>
            )}
          </div>
          <div className="row" style={{ marginTop: 10 }}>
            <span className="muted" style={{ fontSize: 13, whiteSpace: "nowrap" }}>
              Hosted agent id
            </span>
            <input
              className="input"
              placeholder="demo"
              value={agentInput}
              onChange={(e) => setAgentInput(e.target.value)}
              onBlur={() => setAgentId(agentInput)}
            />
          </div>
          {note && (
            <div className="warn" style={{ fontSize: 13, marginTop: 10 }}>
              {note}
            </div>
          )}
          <div className="faint" style={{ fontSize: 13, marginTop: 14 }}>
            Out of credits, every paid call answers <code>402</code> with a <code>checkout_url</code>: an agent can top
            itself up the same way you do below.
          </div>
        </div>
      </section>

      <section style={{ marginBottom: 18 }}>
        <div className="packs">
          {PACKS.map((p) => (
            <div key={p.id} className="card bench">
              <div className="eyebrow">{p.id === "fund_monthly" ? "Subscription" : "One-time pack"}</div>
              <h3>{p.name}</h3>
              <div className="price num">{p.price}</div>
              <div className="muted" style={{ fontSize: 14, flex: 1 }}>
                {p.note}
              </div>
              <button className={`btn ${p.id === "credits_1000" ? "primary" : ""}`} onClick={() => buy(p.id)} disabled={busy !== null}>
                {busy === p.id ? "Opening checkout…" : "Buy credits"}
              </button>
            </div>
          ))}
        </div>
        <div className="faint" style={{ fontSize: 12, marginTop: 8 }}>
          Payments by CREEM, test mode: card 4111 1111 1111 1111, any future date, any CVC.
        </div>
      </section>

      <section className="card">
        <div className="card-title">Recent entries</div>
        <table className="table">
          <thead>
            <tr>
              <th>When</th>
              <th>What</th>
              <th className="r">Credits</th>
            </tr>
          </thead>
          <tbody>
            {[...entries]
              .sort((a, b) => (a.created_at < b.created_at ? 1 : -1))
              .slice(0, 30)
              .map((e, i) => {
                const credit = e.side === "credit";
                return (
                  <tr key={`${e.created_at}-${i}`} className="fade-in">
                    <td className="mono muted">{dateTime(e.created_at)}</td>
                    <td>{e.description ?? (credit ? "Credit" : "Debit")}</td>
                    <td className={`r num ${credit ? "proven" : "warn"}`} style={{ fontWeight: 800 }}>
                      {credit ? "+" : "−"}
                      {int(Math.abs(e.amount))}
                    </td>
                  </tr>
                );
              })}
            {!entries.length && (
              <tr>
                <td colSpan={3} className="muted">
                  No entry yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>
    </main>
  );
}
