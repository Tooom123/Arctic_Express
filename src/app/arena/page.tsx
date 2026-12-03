import { Suspense } from "react";
import { Heading } from "@astryxdesign/core/Heading";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { VStack } from "@astryxdesign/core/VStack";
import { sourcesBoard } from "../sources/load";
import { ArenaView } from "./ArenaView";

export const metadata = { title: "Arena — HINDSIGHT" };
export const dynamic = "force-dynamic";

/** Shown while the client view loads (never a blank page). */
function Loading() {
  return (
    <main className="shell">
      <VStack gap={8}>
        <Heading level={1}>Arena</Heading>
        <VStack gap={3} aria-busy="true">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} height={40} index={i} />
          ))}
        </VStack>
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
