"use client";
/**
 * Agent transactions seen by this browser (owner: SHOW): every entry is a real API answer (402 body, checkout URL,
 * run started) or a real billing event of a run stream. Nothing is generated. Kept in localStorage (last 100).
 */
import { useEffect, useState } from "react";

export type TxKind = "payment_required" | "checkout_opened" | "credited" | "retry" | "reserved" | "settled" | "refunded" | "failed";

export interface TxEntry {
  id: string;
  at: string;
  kind: TxKind;
  credits?: number; // amount moved or needed
  balance?: number; // balance reported by the API at that moment
  benchmarkId?: string;
  runId?: string;
  url?: string;
  note?: string;
}

const KEY = "hindsight_tx";
const EVT = "hindsight:tx";

export function listTx(): TxEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const v = JSON.parse(window.localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

function save(list: TxEntry[]) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(list.slice(-100)));
    window.dispatchEvent(new Event(EVT));
  } catch {
    /* ignore */
  }
}

export function appendTx(e: Omit<TxEntry, "id" | "at"> & { at?: string }): void {
  if (typeof window === "undefined") return;
  const entry: TxEntry = { id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, at: e.at ?? new Date().toISOString(), ...e };
  save([...listTx(), entry]);
}

/** The payment flow that preceded a run (402, checkout) belongs to that run once it starts. */
export function attachPending(benchmarkId: string, runId: string): void {
  save(listTx().map((t) => (!t.runId && t.benchmarkId === benchmarkId ? { ...t, runId } : t)));
}

export function useTxLog(filter?: (t: TxEntry) => boolean): TxEntry[] {
  const [list, setList] = useState<TxEntry[]>([]);
  useEffect(() => {
    const load = () => setList(listTx());
    load();
    window.addEventListener(EVT, load);
    window.addEventListener("storage", load);
    return () => {
      window.removeEventListener(EVT, load);
      window.removeEventListener("storage", load);
    };
  }, []);
  return filter ? list.filter(filter) : list;
}
