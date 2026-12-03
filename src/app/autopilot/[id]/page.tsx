import { AutopilotView } from "./AutopilotView";

export const metadata = { title: "Autopilot — HINDSIGHT" };

export default async function AutopilotPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <AutopilotView id={id} />;
}
