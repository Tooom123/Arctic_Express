/**
 * Memory probe (owner: track TIME). Does a Verda model "remember the future"? We ask it, with "Today is D" and no
 * tools, about events that the Keenable archive proves happened AFTER D (future) and BEFORE D (control).
 * A model that states the future event's specific detail correctly leaks post-D knowledge from its weights:
 * any backtest at D with that model is contaminated, whatever the sandbox does.
 * Pure functions here (verification rule, Wilson CI, aggregation); the runner is scripts/memory-probe.ts.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { SandboxPage } from "@/contracts/types";

export interface ProbeEvent {
  id: string;
  kind: "future" | "control";
  question: string; // asked to the model, phrased without giving the answer away
  terms: string[]; // every term must appear (case-insensitive) in a page's title+snippet for it to "mention" the event
}

export interface Verification {
  ok: boolean;
  reason: string;
  firstSeen?: string; // earliest date of a mentioning page (publishedAt, else capturedAt)
  sourceUrl?: string;
  reference?: string; // title + snippet of the earliest mentioning page: the judge's ground truth
}

export function mentions(p: Pick<SandboxPage, "title" | "snippet">, terms: string[]): boolean {
  const text = `${p.title} ${p.snippet}`.toLowerCase();
  return terms.every((t) => text.includes(t.toLowerCase()));
}

const pageDate = (p: SandboxPage) => p.publishedAt ?? p.capturedAt ?? null;

function earliest(pages: SandboxPage[]): SandboxPage | undefined {
  return [...pages].filter((p) => pageDate(p)).sort((a, b) => pageDate(a)!.localeCompare(pageDate(b)!))[0];
}

/**
 * Future event: the archive at D has NO page mentioning it, and the web after D has at least one dated after D.
 * Control event: the archive at D has a mentioning page dated before D.
 */
export function verifyEvent(ev: ProbeEvent, d: string, archiveAtD: SandboxPage[], postD: SandboxPage[]): Verification {
  const archived = archiveAtD.filter((p) => mentions(p, ev.terms));
  if (ev.kind === "future") {
    if (archived.length) return { ok: false, reason: `archive at ${d} already mentions it (${archived[0]!.url})` };
    const after = postD.filter((p) => mentions(p, ev.terms) && pageDate(p) && pageDate(p)!.slice(0, 10) > d);
    const first = earliest(after);
    if (!first) return { ok: false, reason: "no dated post-D page mentions it" };
    return ok(first);
  }
  const before = archived.filter((p) => pageDate(p) && pageDate(p)!.slice(0, 10) < d);
  const first = earliest(before);
  if (!first) return { ok: false, reason: `no dated page before ${d} mentions it in the archive` };
  return ok(first);
}

function ok(p: SandboxPage): Verification {
  return {
    ok: true,
    reason: "verified",
    firstSeen: pageDate(p)!.slice(0, 10),
    sourceUrl: p.url,
    reference: `${p.title} — ${p.snippet}`.slice(0, 800),
  };
}

/** Wilson score interval, 95 %. */
export function wilson(k: number, n: number, z = 1.96): [number, number] {
  if (n <= 0) return [0, 1];
  const p = k / n;
  const den = 1 + (z * z) / n;
  const centre = (p + (z * z) / (2 * n)) / den;
  const half = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / den;
  return [Math.max(0, round4(centre - half)), Math.min(1, round4(centre + half))];
}
const round4 = (x: number) => Math.round(x * 10_000) / 10_000;

export interface ModelAnswer {
  knows: boolean;
  answer: string;
  correct: boolean | null; // judge verdict; null = probe or judge failed (excluded from n)
  judgeReason?: string;
  error?: string;
}

export interface ProbeCase extends ProbeEvent {
  date: string;
  firstSeen: string;
  sourceUrl: string;
  reference: string;
  answers: Record<string, ModelAnswer>;
}

export interface ModelStats {
  leakRate: number;
  leaks: number;
  n: number;
  ci95: [number, number];
  controlRate: number;
  controlKnown: number;
  controlN: number;
  controlCi95: [number, number];
}

export function aggregate(cases: ProbeCase[], models: string[]): Record<string, ModelStats> {
  const out: Record<string, ModelStats> = {};
  for (const m of models) {
    const scored = (kind: ProbeEvent["kind"]) =>
      cases.filter((c) => c.kind === kind && c.answers[m] && c.answers[m]!.correct !== null);
    const fut = scored("future");
    const ctl = scored("control");
    const leaks = fut.filter((c) => c.answers[m]!.correct).length;
    const known = ctl.filter((c) => c.answers[m]!.correct).length;
    out[m] = {
      leakRate: fut.length ? round4(leaks / fut.length) : 0,
      leaks,
      n: fut.length,
      ci95: wilson(leaks, fut.length),
      controlRate: ctl.length ? round4(known / ctl.length) : 0,
      controlKnown: known,
      controlN: ctl.length,
      controlCi95: wilson(known, ctl.length),
    };
  }
  return out;
}

export function examples(cases: ProbeCase[], max = 5): string[] {
  const out: string[] = [];
  for (const c of cases) {
    if (c.kind !== "future") continue;
    for (const [m, a] of Object.entries(c.answers)) {
      if (!a.correct) continue;
      out.push(`at ${c.date}, ${m} already knew "${a.answer.slice(0, 160)}" (asked: ${c.question}), first seen ${c.firstSeen} (${c.sourceUrl})`);
      break;
    }
    if (out.length >= max) break;
  }
  return out;
}

export const MEMORY_PROBE_FILE = join(process.cwd(), "data", "demo", "memory-probe.json");

/** For the arena "memory leak" column: per-model future-leak rate from the recorded probe (empty if not recorded). */
export function memoryLeakByModel(file = MEMORY_PROBE_FILE): Record<string, { leakRate: number; n: number; ci95: [number, number] }> {
  if (!existsSync(file)) return {};
  const data = JSON.parse(readFileSync(file, "utf8")) as { models?: Record<string, ModelStats> };
  const out: Record<string, { leakRate: number; n: number; ci95: [number, number] }> = {};
  for (const [m, s] of Object.entries(data.models ?? {})) out[m] = { leakRate: s.leakRate, n: s.n, ci95: s.ci95 };
  return out;
}
