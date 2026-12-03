/**
 * Simulated calendar (owner: track HARNESS). ARCHITECTURE §3.3 / §6.1.
 * A step D is played if D + stepDays ≤ period.to (its outcome is known inside the period).
 * dev 2025-07-01 → 2025-09-30 every 7 d = 13 steps; holdout 2025-10-01 → 2025-11-30 = 8 steps.
 */
import type { Period } from "@/contracts/types";

export function addDays(date: string, days: number): string {
  const d = new Date(date + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Decision dates of a period. */
export function stepDates(p: Period, stepDays: number): string[] {
  const out: string[] = [];
  for (let d = p.from; addDays(d, stepDays) <= p.to; d = addDays(d, stepDays)) out.push(d);
  return out;
}

/** Every date whose close is needed: the step dates plus the close one step after each (withNext). */
export function gridDates(p: Period, stepDays: number, withNext = true): string[] {
  const steps = stepDates(p, stepDays);
  if (!withNext || steps.length === 0) return steps;
  return [...steps, addDays(steps[steps.length - 1]!, stepDays)];
}
