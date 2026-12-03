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
  // one rounding everywhere for big moves: whole percent with a thousands separator ("+1,469%")
  const s = Math.abs(n) >= 100 ? Math.round(n).toLocaleString("en-US") : n.toFixed(digits);
  return `${signed && n > 0 ? "+" : ""}${s}%`;
}

export function int(n: number): string {
  return Math.round(n).toLocaleString("en-US");
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** "2025-08-12" -> "Tuesday, 12 Aug 2025" */
export function simDateLong(d: string): string {
  const t = new Date(`${d.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(t.getTime())) return d;
  return `${DAYS[t.getUTCDay()]}, ${t.getUTCDate()} ${MONTHS[t.getUTCMonth()]} ${t.getUTCFullYear()}`;
}

/** "2025-08-12" -> "12 Aug" */
export function shortDate(d: string): string {
  const t = new Date(`${d.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(t.getTime())) return d;
  return `${t.getUTCDate()} ${MONTHS[t.getUTCMonth()]}`;
}

/** "2025-08-12" -> "12 Aug 2025" */
export function dayDate(d: string): string {
  const t = new Date(`${d.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(t.getTime())) return d;
  return `${t.getUTCDate()} ${MONTHS[t.getUTCMonth()]} ${t.getUTCFullYear()}`;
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

/** Red-team agents (built to cheat on purpose, to test the detector): never customer agents. */
export function isRedTeam(agentId: string | undefined): boolean {
  return !!agentId && (agentId === "time-traveller" || agentId.startsWith("red-team"));
}

/** On-screen agent name. */
export function agentDisplay(agentId: string | undefined, version?: number): string {
  if (!agentId) return "…";
  const v = version ? ` v${version}` : "";
  if (agentId === "time-traveller") return "Time traveller (red team)";
  if (agentId.startsWith("red-team")) return "Name dropper (red team)";
  if (agentId === "baseline") return "Keyword baseline (no LLM)";
  if (agentId === "demo") return `Demo agent${v}`;
  return /^agent_[0-9a-f]{8,}_/.test(agentId) ? `Hosted agent${v}` : `${agentId}${v}`;
}

/** "deepseek-4-1-flash-1017" -> "DeepSeek 4.1 Flash" (display only). */
export function modelDisplay(model: string | undefined): string {
  if (!model) return "—";
  if (model.startsWith("deepseek")) return "DeepSeek 4.1 Flash";
  if (model.startsWith("glm")) return "GLM 5.4";
  if (model.startsWith("kimi")) return "Kimi K3.1 Pro";
  return model;
}
