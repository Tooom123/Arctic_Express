import { redirect } from "next/navigation";
import { featuredRecorded } from "@/api/recorded";
import { ReportView } from "./ReportView";

export const metadata = { title: "Report — Creemable.ai" };
export const dynamic = "force-dynamic";

export default async function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (id === "demo") {
    const f = featuredRecorded();
    if (f) redirect(`/runs/${f.runId}/report`);
  }
  return <ReportView id={id} />;
}
