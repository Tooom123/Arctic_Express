"use client";
/** Autopilot screen (ARCHITECTURE §10, §12 priority 2): the agent pays to improve itself. Real data only. */
import { useEffect, useState } from "react";
import type { AutopilotIteration, AutopilotSession, Report } from "@/contracts/types";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { LaunchButton } from "../../_components/LaunchButton";
import { autopilotStreamUrl, getAutopilot, getBenchmarks, getDemoRuns, getRun, type RecordedSummary } from "../../_lib/api";
import { agentDisplay, int, modelDisplay } from "../../_lib/format";
import { HiddenPeriod, type HoldoutSide } from "./HiddenPeriod";
import { Lineage, type LineageNode, type LineageRound } from "./Lineage";

const STATUS: Record<AutopilotSession["status"], string> = {
  running: "Running",
  done: "Done",
  stopped_budget: "Stopped: budget",
  stopped_no_gain: "Stopped: no gain",
  failed: "Failed",
};

function parse(raw: string): Record<string, unknown> | null {
  try {
    const o = JSON.parse(raw);
    return o && typeof o === "object" ? o : null;
  } catch {
    return null;
  }
}

type Load = { state: "loading" } | { state: "none" } | { state: "live"; session: AutopilotSession };

function useAutopilot(id: string): Load {
  const [load, setLoad] = useState<Load>({ state: "loading" });

  useEffect(() => {
    let cancelled = false;
    let es: EventSource | null = null;
    const set = (s: AutopilotSession) => !cancelled && setLoad({ state: "live", session: s });
    (async () => {
      const r = await getAutopilot(id);
      if (cancelled) return;
      if (!r.ok || !r.data?.id) return setLoad({ state: "none" });
      set(r.data);
      if (r.data.status !== "running") return;
      const refetch = () => void getAutopilot(id).then((x) => x.ok && x.data?.id && set(x.data));
      es = new EventSource(autopilotStreamUrl(id));
      const onIteration = (m: MessageEvent) => {
        const o = parse(String(m.data));
        if (!o) return;
        const it = (o.data && typeof o.data === "object" ? o.data : o) as AutopilotIteration;
        if (typeof it.configVersion !== "number" || !it.runId) return;
        setLoad((l) =>
          l.state === "live" && !l.session.iterations.some((x) => x.runId === it.runId)
            ? { state: "live", session: { ...l.session, iterations: [...l.session.iterations, it] } }
            : l,
        );
      };
      es.addEventListener("session", ((m: MessageEvent) => {
        const o = parse(String(m.data));
        const s = (o?.data && typeof o.data === "object" ? o.data : o) as AutopilotSession | null;
        if (s && Array.isArray(s.iterations)) set(s);
      }) as EventListener);
      es.addEventListener("iteration", onIteration as EventListener);
      es.addEventListener("status", refetch);
      es.addEventListener("end", () => {
        es?.close();
        es = null;
        refetch();
      });
      es.onmessage = (m) => {
        const o = parse(String(m.data));
        if (o?.type === "iteration") onIteration(m);
        else if (o?.type === "status") refetch();
      };
    })();
    return () => {
      cancelled = true;
      es?.close();
    };
  }, [id]);

  return load;
}

function useBenchmarkName(id: string | undefined): string {
  const [name, setName] = useState<string | null>(null);
  useEffect(() => {
    if (!id) return;
    void getBenchmarks().then((r) => {
      if (r.ok && Array.isArray(r.data)) setName(r.data.find((b) => b.id === id)?.name ?? null);
    });
  }, [id]);
  return name ?? (id ? id.charAt(0).toUpperCase() + id.slice(1) : "");
}

function holdoutOf(r: Report | undefined): HoldoutSide | undefined {
  if (!r) return undefined;
  return {
    version: r.configVersion ?? 1,
    runId: r.runId,
    provenPct: r.provenReturnPct,
    score: r.score,
    marketPct: r.marketReturnPct,
    cheated: r.counters?.cheated,
    equity: r.equity,
    period: r.period,
    attemptPenalty: (r as { attemptPenalty?: number }).attemptPenalty,
  };
}

/** Rebuilds the rounds from the flat iteration list and replays the loop's "best" rule (winner must gain > 1 point). */
function buildRounds(s: AutopilotSession) {
  const B = Math.max(1, s.parallelBranches ?? 1);
  const its = s.iterations;
  const chunks: AutopilotIteration[][] = its.length ? [[its[0]]] : [];
  for (let i = 1; i < its.length; i += B) chunks.push(its.slice(i, i + B));

  const winners = chunks.map((c) => c.reduce((a, b) => (b.devScore > a.devScore ? b : a)));
  let best = winners[0];
  for (const w of winners.slice(1)) if (best && w.devScore > best.devScore + 1) best = w;

  const rounds: LineageRound[] = chunks.map((c, ri) => {
    const parent = ri > 0 ? winners[ri - 1] : undefined;
    return {
      key: `r${ri}`,
      label: ri === 0 ? "Baseline" : `Round ${ri}${c.length > 1 ? ` · ${c.length} branches` : ""}`,
      nodes: c.map(
        (it, bi): LineageNode => ({
          key: it.runId,
          version: it.configVersion,
          title: it.appliedRecommendation,
          devScore: it.devScore,
          provenPct: it.provenReturnPct,
          credits: it.creditsSpent,
          runId: it.runId,
          state: it === winners[ri] ? "kept" : "dropped",
          badge: it === best ? { text: "Best", ink: true } : it === winners[ri] && ri > 0 ? { text: "Kept" } : undefined,
          delta: parent ? it.devScore - parent.devScore : undefined,
          branch: c.length > 1 ? String.fromCharCode(65 + bi) : undefined,
        }),
      ),
    };
  });

  const holdoutStarted = !!s.baselineHoldout;
  let queued = 0;
  if (s.status === "running" && !holdoutStarted && rounds.length < s.maxIterations) {
    const last = winners[winners.length - 1];
    const v = (last?.configVersion ?? 0) + 1;
    const slots = rounds.length === 0 ? 1 : B;
    rounds.push({
      key: "pending",
      label: rounds.length === 0 ? "Baseline" : `Round ${rounds.length}${slots > 1 ? ` · ${slots} branches` : ""}`,
      nodes: Array.from({ length: slots }, (_, k) => ({
        key: `p${k}`,
        version: rounds.length === 0 ? 1 : v,
        title: rounds.length === 0 ? "Starting config" : "Applying the next recommendation",
        state: "pending" as const,
        branch: slots > 1 ? String.fromCharCode(65 + k) : undefined,
      })),
    });
    queued = Math.max(0, s.maxIterations - rounds.length);
  }
  return { rounds, queued, best, B };
}

function SessionView({ s, ledger }: { s: AutopilotSession; ledger?: Ledger }) {
  const bench = useBenchmarkName(s.benchmarkId);
  const { rounds, B } = buildRounds(s);
  const spentIts = s.iterations.reduce((n, it) => n + it.creditsSpent, 0);
  const hold = [s.baselineHoldout, s.finalHoldout && s.finalHoldout.runId !== s.baselineHoldout?.runId ? s.finalHoldout : undefined].filter((h): h is Report => !!h);
  const spent = spentIts + hold.reduce((n, h) => n + (h.creditsCharged ?? 0), 0);
  const paidRuns = s.iterations.filter((it) => it.creditsSpent > 0).length + hold.filter((h) => h.creditsCharged).length;
  const doneRounds = rounds.filter((r) => r.key !== "pending").length;
  const iterationsOver = s.status !== "running" || doneRounds >= s.maxIterations;

  return (
    <main className="shell">
      <VStack gap={8}>
        <HStack hAlign="between" vAlign="end" wrap="wrap" gap={4}>
          <VStack gap={1}>
            <Text type="supporting" color="secondary">
              Autopilot · {bench} · {STATUS[s.status]}
              {B > 1 ? ` · ${B} branches` : ""}
            </Text>
            <Heading level={1}>{agentDisplay(s.agentId)}</Heading>
          </VStack>
          <LaunchButton what="autopilot" benchmarkId="mini" label="New autopilot" />
        </HStack>

        <HiddenPeriod
          sources={/sources|trend/.test(s.benchmarkId)}
          before={holdoutOf(s.baselineHoldout)}
          after={holdoutOf(s.finalHoldout)}
          pendingCopy={
            s.status === "failed"
              ? "Failed before the hidden period."
              : s.status === "running"
                ? iterationsOver
                  ? "Playing now."
                  : "Played once the rounds are over."
                : "Not played for this session."
          }
        />

        <VStack gap={3}>
          <Heading level={2}>Versions</Heading>
          <Lineage rounds={rounds} hideProven={/sources|trend/.test(s.benchmarkId)} />
          {ledger ? (
            <Text type="supporting" color="secondary" hasTabularNumbers>
              Credits {int(ledger.peak)} → {int(ledger.end)}
              {ledger.bought ? ` (bought ${int(ledger.bought)} with CREEM` : " ("}
              {`${ledger.bought ? ", " : ""}paid ${int(s.iterations.length + ledger.holdouts)} runs)`}
              {ledger.reports ? ` · ${int(ledger.reports)} signed reports` : ""}
            </Text>
          ) : null}
          {!ledger && spent > 0 && (
            <Text type="supporting" color="secondary" hasTabularNumbers>
              Spent {int(spent)} credits over {int(paidRuns)} paid run{paidRuns === 1 ? "" : "s"}
            </Text>
          )}
        </VStack>
      </VStack>
    </main>
  );
}

// ---------- No session: empty state + the recorded Markets lineage ----------

type Recorded = { rounds: LineageRound[]; before?: HoldoutSide; after?: HoldoutSide; devDelta?: { provenPts: number; version: number }; model?: string };

function latestByVersion(runs: RecordedSummary[]): RecordedSummary[] {
  const m = new Map<number, RecordedSummary>();
  for (const r of runs) {
    const v = r.configVersion ?? 1;
    const cur = m.get(v);
    if (!cur || r.recordedAt > cur.recordedAt) m.set(v, r);
  }
  return [...m.values()].sort((a, b) => (a.configVersion ?? 1) - (b.configVersion ?? 1));
}

function useRecordedLineage(): Recorded | null | "loading" {
  const [rec, setRec] = useState<Recorded | null | "loading">("loading");
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const r = await getDemoRuns();
      if (!r.ok) return !cancelled && setRec(null);
      const mine = r.data.runs.filter((x) => x.benchmarkId === "markets" && x.agentId === "demo");
      const dev = latestByVersion(mine.filter((x) => x.kind === "dev"));
      const hold = latestByVersion(mine.filter((x) => x.kind === "holdout"));
      if (!dev.length) return !cancelled && setRec(null);
      const holdVersions = new Set(hold.map((h) => h.configVersion ?? 1));
      const rounds: LineageRound[] = dev.map((d, i) => {
        const v = d.configVersion ?? 1;
        const prev = dev[i - 1];
        return {
          key: d.runId,
          label: i === 0 ? "Baseline" : `Hand-tuned · step ${i}`,
          nodes: [
            {
              key: d.runId,
              version: v,
              title: i === 0 ? undefined : `Tuned from v${prev.configVersion ?? 1}'s recommendations`,
              devScore: d.score,
              provenPct: d.provenReturnPct,
              credits: null,
              runId: d.runId,
              state: "kept",
              badge: holdVersions.has(v) ? { text: "Played on hidden period" } : undefined,
              delta: prev && typeof d.score === "number" && typeof prev.score === "number" ? d.score - prev.score : undefined,
            },
          ],
        };
      });
      const h1 = hold.find((h) => (h.configVersion ?? 1) === 1);
      const hN = hold.length > 1 ? hold[hold.length - 1] : undefined;
      const side = async (h: RecordedSummary | undefined): Promise<HoldoutSide | undefined> => {
        if (!h) return undefined;
        const g = await getRun(h.runId);
        const rep = g.ok ? g.data.report : null;
        return {
          version: h.configVersion ?? 1,
          runId: h.runId,
          provenPct: h.provenReturnPct ?? rep?.provenReturnPct ?? 0,
          score: h.score ?? rep?.score ?? 0,
          marketPct: h.marketReturnPct ?? rep?.marketReturnPct,
          cheated: h.cheated ?? rep?.counters.cheated,
          equity: rep?.equity,
          period: rep?.period,
        };
      };
      const [before, after] = await Promise.all([side(h1), side(hN && hN !== h1 ? hN : undefined)]);
      const d1 = dev.find((d) => (d.configVersion ?? 1) === 1);
      const dN = after ? dev.find((d) => (d.configVersion ?? 1) === after.version) : undefined;
      const devDelta =
        d1 && dN && typeof d1.provenReturnPct === "number" && typeof dN.provenReturnPct === "number"
          ? { provenPts: dN.provenReturnPct - d1.provenReturnPct, version: after!.version }
          : undefined;
      if (!cancelled) setRec({ rounds, before, after, devDelta, model: dev[0].model });
    })();
    return () => {
      cancelled = true;
    };
  }, []);
  return rec;
}

function NoSession() {
  const rec = useRecordedLineage();
  if (rec === "loading") return <main className="shell" aria-busy="true" />;
  const launch = <LaunchButton what="autopilot" benchmarkId="mini" label="Start an autopilot on Mini" primary />;
  if (!rec)
    return (
      <main className="shell">
        <EmptyState title="No autopilot yet" description="The agent buys its own runs to get better." actions={launch} />
      </main>
    );
  return (
    <main className="shell">
      <VStack gap={8}>
        <HStack hAlign="between" vAlign="end" wrap="wrap" gap={4}>
          <VStack gap={1}>
            <Text type="supporting" color="secondary">
              Markets · recorded lineage{rec.model ? ` · ${modelDisplay(rec.model)}` : ""} · tuned by hand, not billed
            </Text>
            <Heading level={1}>Autopilot</Heading>
          </VStack>
          {launch}
        </HStack>
        <HiddenPeriod before={rec.before} after={rec.after} pendingCopy="No hidden-period run recorded." />
        <VStack gap={3}>
          <Heading level={2}>Versions</Heading>
          <Lineage rounds={rec.rounds} />
        </VStack>
      </VStack>
    </main>
  );
}

/** From the recorded session file (data/demo/autopilot/<id>.json), read server-side by page.tsx. */
export interface Ledger {
  peak: number;
  end: number;
  bought: number;
  holdouts: number;
  reports: number;
}

export function AutopilotView({ id, ledger }: { id: string; ledger?: Ledger }) {
  const load = useAutopilot(id);
  if (load.state === "loading") return <main className="shell" aria-busy="true" />;
  if (load.state === "none") return <NoSession />;
  return <SessionView s={load.session} ledger={ledger} />;
}
