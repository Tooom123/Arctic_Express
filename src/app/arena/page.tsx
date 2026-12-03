import { Suspense } from "react";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { VStack } from "@astryxdesign/core/VStack";
import { loadSourcesView, sourcesBoard } from "../sources/load";
import { loadImprovement } from "../improvement/data";
import { PageHeader } from "../_components/PageHeader";
import { ArenaView } from "./ArenaView";
import type { SourceCard } from "./TrendSourcesBoard";

export const metadata = { title: "Arena — Creemable.ai" };
export const dynamic = "force-dynamic";

/** Shown while the client view loads (never a blank page). */
function Loading() {
  return (
    <main className="shell">
      <PageHeader page="Arena" title="Every agent, ranked on the same test" />
      <VStack gap={3} aria-busy="true">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} height={40} index={i} />
        ))}
      </VStack>
    </main>
  );
}

export default function ArenaPage() {
  let sources: SourceCard[] = [];
  try {
    const board = sourcesBoard();
    // Extra per-version facts read from the same recorded data: the model of the replayed run and the invented-source
    // count of improvement.json. Missing values stay null (the card then drops the figure).
    let invented = new Map<number, number | null>();
    let plain = new Map<number, string>();
    try {
      const imp = loadImprovement();
      invented = new Map((imp?.versions ?? []).map((v) => [v.v, v.dev.invented]));
      plain = new Map((imp?.versions ?? []).map((v) => [v.v, v.plain]));
    } catch {
      /* keep empty */
    }
    sources = board.map((r) => {
      let model: string | null = null;
      try {
        model = r.runId ? (loadSourcesView(r.runId)?.model ?? null) : null;
      } catch {
        model = null;
      }
      return { ...r, model, invented: invented.get(r.version) ?? null, plain: plain.get(r.version) ?? null };
    });
  } catch {
    sources = [];
  }
  return (
    <Suspense fallback={<Loading />}>
      <ArenaView sources={sources} />
    </Suspense>
  );
}
