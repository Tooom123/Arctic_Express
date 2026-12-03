import { LiveRun } from "./LiveRun";

export const metadata = { title: "Live run — HINDSIGHT" };

export default async function RunPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <LiveRun id={id} />;
}
