import { ReportView } from "./ReportView";

export const metadata = { title: "Report — HINDSIGHT" };

export default async function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ReportView id={id} />;
}
