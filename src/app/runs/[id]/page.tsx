import { redirect } from "next/navigation";
import { featuredRecorded } from "@/api/recorded";
import { LiveRun } from "./LiveRun";

export const metadata = { title: "Live run — Creemable.ai" };
export const dynamic = "force-dynamic";

export default async function RunPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // /runs/demo = the featured REAL recorded run (widest raw − proven gap); the sample fixture only if none exists.
  if (id === "demo") {
    const f = featuredRecorded();
    if (f) redirect(`/runs/${f.runId}`);
  }
  return <LiveRun id={id} />;
}
