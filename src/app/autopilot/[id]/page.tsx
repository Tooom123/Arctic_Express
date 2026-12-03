import { redirect } from "next/navigation";
import { latestFinishedSession } from "@/agents/autopilot";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { AutopilotView, type Ledger } from "./AutopilotView";

/** Credits story of a recorded session (data/demo/autopilot/<id>.json): peak balance, end balance, CREEM purchase, holdout runs, signed reports. */
function ledgerOf(id: string): Ledger | undefined {
  if (!/^ap_[a-z0-9]+$/i.test(id)) return undefined;
  const f = join(process.cwd(), "data/demo/autopilot", `${id}.json`);
  if (!existsSync(f)) return undefined;
  try {
    const d = JSON.parse(readFileSync(f, "utf8")) as {
      balanceTimeline?: { balance: number; event: string }[];
      reports?: unknown[] | Record<string, unknown>;
      session?: { baselineHoldout?: unknown; finalHoldout?: unknown };
    };
    const tl = (d.balanceTimeline ?? []).filter((x) => typeof x.balance === "number");
    if (!tl.length) return undefined;
    const buyAt = tl.findIndex((x) => /bought/i.test(x.event));
    const bought = buyAt > 0 ? tl[buyAt].balance - tl[buyAt - 1].balance : 0;
    return {
      peak: Math.max(...tl.map((x) => x.balance)),
      end: tl[tl.length - 1].balance,
      bought: Math.max(0, bought),
      holdouts: (d.session?.baselineHoldout ? 1 : 0) + (d.session?.finalHoldout ? 1 : 0),
      reports: Array.isArray(d.reports) ? d.reports.length : d.reports && typeof d.reports === "object" ? Object.keys(d.reports).length : 0,
    };
  } catch {
    return undefined;
  }
}

export const metadata = { title: "Autopilot — Creemable.ai" };
export const dynamic = "force-dynamic";

export default async function AutopilotPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // /autopilot/demo opens the latest real finished session; the labelled SAMPLE only when none exists yet.
  if (id === "demo") {
    let real: string | null = null;
    try {
      real = latestFinishedSession();
    } catch {
      real = null;
    }
    if (real) redirect(`/autopilot/${real}`);
  }
  return <AutopilotView id={id} ledger={ledgerOf(id)} />;
}
