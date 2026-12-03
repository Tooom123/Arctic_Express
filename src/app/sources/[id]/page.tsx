import { redirect } from "next/navigation";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { compareOptions, datasetTrendCount, demoRunId, loadSourcesView } from "../load";
import { YearLapse } from "./YearLapse";

export const metadata = { title: "Trend sources run — Creemable.ai" };
export const dynamic = "force-dynamic";

/** /sources/<runId>: a recorded trend-sources run played as a 2024 time-lapse. /sources/demo = the demo run. */
export default async function SourcesRunPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (id === "demo") {
    const demo = demoRunId();
    if (demo) redirect(`/sources/${demo}`);
  }
  const view = id === "demo" ? null : loadSourcesView(id);
  if (!view) {
    return (
      <main className="shell">
        <EmptyState
          title="No recorded run yet"
          description={id === "demo" ? "The trend-sources runs are written to data/demo/sources/runs/ by npm run sources." : `There is no recorded trend-sources run named ${id}.`}
          headingLevel={1}
        />
      </main>
    );
  }
  return <YearLapse view={view} options={compareOptions(view)} totalTrends={datasetTrendCount()} />;
}
