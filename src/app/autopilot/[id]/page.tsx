import { redirect } from "next/navigation";
import { latestFinishedSession } from "@/agents/autopilot";
import { AutopilotView } from "./AutopilotView";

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
  return <AutopilotView id={id} />;
}
