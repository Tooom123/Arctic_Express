"use client";
/** Arena error boundary: a crash in the view shows a retry instead of a blank page. */
import { Button } from "@astryxdesign/core/Button";
import { EmptyState } from "@astryxdesign/core/EmptyState";

export default function ArenaError({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <main className="shell">
      <EmptyState title="The arena did not load" description={error.message || "Unexpected error"} actions={<Button label="Retry" onClick={reset} />} />
    </main>
  );
}
