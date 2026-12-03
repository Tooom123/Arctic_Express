import { Suspense } from "react";
import { ArenaView } from "./ArenaView";

export const metadata = { title: "Arena — HINDSIGHT" };

export default function ArenaPage() {
  return (
    <Suspense fallback={<main className="shell" />}>
      <ArenaView />
    </Suspense>
  );
}
