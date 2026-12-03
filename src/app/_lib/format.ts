/** Formatters shared by the UI (owner: SHOW). */

export function usd(n: number, digits = 0): string {
  return n.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: digits,
    minimumFractionDigits: digits,
  });
}

export function smallUsd(n: number): string {
  return n < 0.01 && n > 0 ? `$${n.toFixed(4)}` : `$${n.toFixed(2)}`;
}

export function pct(n: number, digits = 1, signed = true): string {
  const s = n.toFixed(digits);
  return `${signed && n > 0 ? "+" : ""}${s}%`;
}

export function int(n: number): string {
  return Math.round(n).toLocaleString("en-US");
}

/** "2025-08-12" -> "Tue, 12 Aug 2025" */
export function simDateLong(d: string): string {
  const t = new Date(`${d.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(t.getTime())) return d;
  return t.toLocaleDateString("en-GB", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function shortDate(d: string): string {
  const t = new Date(`${d.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(t.getTime())) return d;
  return t.toLocaleDateString("en-GB", { day: "2-digit", month: "short", timeZone: "UTC" });
}

export function dateTime(d: string): string {
  const t = new Date(d);
  if (Number.isNaN(t.getTime())) return d;
  return t.toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
}

export function domainOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export function clamp(x: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, x));
}

export function stepsInPeriod(from: string, to: string, stepDays: number): number {
  const a = Date.parse(`${from}T00:00:00Z`);
  const b = Date.parse(`${to}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b) || stepDays <= 0) return 0;
  // the last date of a period is the final mark, not a decision step (mini: 4 steps, markets: 13)
  return Math.floor((b - a) / (stepDays * 86400000));
}

export function addDays(d: string, n: number): string {
  const t = new Date(`${d.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(t.getTime())) return d;
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
}

/** On-screen agent name: the time traveller is a red-team agent built to cheat, never a customer agent. */
export function agentDisplay(agentId: string | undefined): string {
  if (!agentId) return "…";
  if (agentId === "time-traveller") return "red-team agent (built to cheat)";
  return /^agent_[0-9a-f]{8,}_/.test(agentId) ? "hosted agent" : agentId;
}
