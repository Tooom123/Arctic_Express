import { Suspense } from "react";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { VStack } from "@astryxdesign/core/VStack";
import { sourcesBoard } from "../sources/load";
import { PageHeader } from "../_components/PageHeader";
import { ArenaView } from "./ArenaView";

export const metadata = { title: "Arena — HINDSIGHT" };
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
  let sources: ReturnType<typeof sourcesBoard> = [];
  try {
    sources = sourcesBoard();
  } catch {
    sources = [];
  }
  return (
    <Suspense fallback={<Loading />}>
      <ArenaView sources={sources} />
    </Suspense>
  );
}
