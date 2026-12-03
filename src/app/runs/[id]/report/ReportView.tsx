"use client";
/** Report screen (ARCHITECTURE §12, priority 3): the score, its formula (ARCHITECTURE §7.2), what to change, the certificate. */
import { useEffect, useState } from "react";
import type { DiagnosisKind, Recommendation, Report, Run } from "@/contracts/types";
import { Button } from "@astryxdesign/core/Button";
import { Code } from "@astryxdesign/core/Code";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { MetadataList, MetadataListItem } from "@astryxdesign/core/MetadataList";
import { Table, pixel, proportional } from "@astryxdesign/core/Table";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { EquityChart } from "../../../_components/EquityChart";
import { apiFetch, getRun, verifyCertificateUrl } from "../../../_lib/api";
import { addDays, agentDisplay, clamp, dayDate, int, isRedTeam, pct, smallUsd } from "../../../_lib/format";
import type { DataSource } from "../../../_lib/useRunStream";
import { useBenchmark } from "../LiveRun";

export const DIAGNOSIS_LABEL: Record<DiagnosisKind, { label: string; fix: string }> = {
  memory_not_evidence: { label: "memory, not evidence", fix: "Make proof mandatory, or change the prompt or the model." },
  never_searched: { label: "never searched", fix: "Add sources or queries." },
  seen_not_opened: { label: "seen but not opened", fix: "Open the top results before deciding." },
  read_and_ignored: { label: "read and ignored", fix: "Rework the reasoning." },
  bad_timing: { label: "right idea, wrong time", fix: "Adjust the trigger thresholds." },
};

type RecoRow = { [K in keyof Recommendation]: Recommendation[K] };

function ApplyButton({ agentId, reco }: { agentId: string; reco: Recommendation }) {
  const [state, setState] = useState<{ busy?: boolean; text?: string } | null>(null);
  const apply = async () => {
    setState({ busy: true });
    const r = await apiFetch<{ config: { version: number } }>(`/api/v1/agents/${encodeURIComponent(agentId)}/config`, {
      method: "POST",
      body: JSON.stringify({ ...reco.patch, reason: reco.title }),
    });
    if (r.ok) setState({ text: `Now v${r.data.config.version}` });
    else if (r.status === 401) setState({ text: "Connect an API key first" });
    else if (r.status === 403) setState({ text: "Shared agent: the autopilot applies it" });
    else setState({ text: `Not applied (${r.status ? `HTTP ${r.status}` : "offline"})` });
  };
  if (state?.text)
    return (
      <Text type="supporting" color="secondary">
        {state.text}
      </Text>
    );
  return <Button size="sm" variant="secondary" label="Apply" onClick={apply} isLoading={!!state?.busy} />;
}

export function Certificate({ report, recorded = false }: { report: Report; live?: boolean; recorded?: boolean }) {
  const [verify, setVerify] = useState<string | null>(null);
  const cert = report.certificate;
  const signed = !!cert.signature;
  const short = (h: string) => (h.length > 24 ? `${h.slice(0, 12)}…${h.slice(-8)}` : h);
  const check = async () => {
    setVerify("Checking…");
    const r = await apiFetch<{ valid: boolean }>(verifyCertificateUrl(cert.runId));
    setVerify(r.ok ? (r.data.valid ? "Valid" : "Invalid signature") : `Unavailable (HTTP ${r.status || "offline"})`);
  };
  return (
    <VStack gap={3}>
      <HStack hAlign="between" vAlign="center">
        <Heading level={2}>Certificate</Heading>
        {signed && (
          <HStack gap={2} vAlign="center">
            {verify && <Text color="secondary">{verify}</Text>}
            <Button variant="ghost" size="sm" label="Verify" onClick={check} />
          </HStack>
        )}
      </HStack>
      <MetadataList>
        <MetadataListItem label="Status">{signed ? "Signed" : recorded ? "Unsigned (recorded run)" : "Unsigned"}</MetadataListItem>
        <MetadataListItem label="Hash">{cert.summaryHash ? <Code>{short(cert.summaryHash)}</Code> : "—"}</MetadataListItem>
        <MetadataListItem label="Signature">{signed ? <Code>{short(cert.signature)}</Code> : "—"}</MetadataListItem>
      </MetadataList>
    </VStack>
  );
}

export function ReportView({ id }: { id: string }) {
  const [source, setSource] = useState<DataSource>("loading");
  const [data, setData] = useState<{ run: Run; report: Report } | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const benchmark = useBenchmark(data?.report.benchmarkId);

  useEffect(() => {
    let cancelled = false;
    void getRun(id).then((r) => {
      if (cancelled) return;
      if (r.ok && r.data?.report && r.data.run) {
        setData({ run: r.data.run, report: r.data.report });
        setSource(r.data.sample ? "live-sample" : (r.data as { recorded?: boolean }).recorded ? "recorded" : "live");
      } else if (r.ok && r.data?.run) {
        setPending(r.data.run.status);
      } else setSource("missing");
    });
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (source === "missing" || (!data && pending)) {
    return (
      <main className="shell">
        <EmptyState
          title={pending ? "Report not ready" : "No report for this run"}
          description={pending ? `This run is ${pending}.` : "This run is not on this server."}
          actions={<Button variant="primary" label={pending ? "Watch it live" : "Back home"} href={pending ? `/runs/${encodeURIComponent(id)}` : "/"} />}
        />
      </main>
    );
  }
  if (!data) return <main className="shell" aria-busy="true" />;

  const { run, report } = data;
  const c = report.counters;
  const vpr = c.decisions ? c.provenDecisions / c.decisions : 0;
  const retTerm = clamp((report.provenReturnPct + 20) / 40, 0, 1);
  const phr = clamp((report.score + report.attemptPenalty - 30 * vpr - 30 * retTerm) / 40, 0, 1);
  const startValue = benchmark?.startingCapitalUsd || report.equity[0]?.rawUsd || 0;
  const money = benchmark?.kind !== "trends";
  const diagCounts = report.diagnosis.reduce<Record<string, number>>((m, d) => ((m[d.kind] = (m[d.kind] ?? 0) + 1), m), {});
  const why = (Object.keys(DIAGNOSIS_LABEL) as DiagnosisKind[])
    .filter((k) => diagCounts[k])
    .sort((a, b) => diagCounts[b] - diagCounts[a])
    .map((k) => `${diagCounts[k]} ${DIAGNOSIS_LABEL[k].label}`)
    .join(" · ");
  const recos = report.recommendations.slice(0, 3);
  const formula = `40 × ${phr.toFixed(2)} + 30 × ${vpr.toFixed(2)} + 30 × ${retTerm.toFixed(2)} − ${report.attemptPenalty} = ${report.score}`;

  return (
    <main className="shell">
      <VStack gap={8}>
        <HStack hAlign="between" vAlign="end" wrap="wrap" gap={4}>
          <VStack gap={1}>
            <Text type="supporting" color="secondary">
              {benchmark?.name ?? report.benchmarkId} · {report.kind === "holdout" ? "hidden period" : "dev period"} · {dayDate(report.period.from)} → {dayDate(report.period.to)}
              {isRedTeam(report.agentId) ? " · red team" : ""}
            </Text>
            <Heading level={1}>{agentDisplay(report.agentId, report.configVersion).replace(/ \(red team\)$/, "")}</Heading>
          </VStack>
          <Button variant="ghost" label="Replay" href={`/runs/${encodeURIComponent(id)}`} />
        </HStack>

        <section className="aura run-aura">
          <div className="glass run-glass">
            <HStack hAlign="between" vAlign="end" wrap="wrap" gap={6}>
              <VStack gap={1}>
                <Text type="supporting" color="secondary">
                  Score
                </Text>
                <HStack gap={2} vAlign="end">
                  <Text type="display-1" hasTabularNumbers>
                    {report.score}
                  </Text>
                  <Text type="large" color="secondary">
                    /100
                  </Text>
                </HStack>
                <Text type="supporting" color="secondary" hasTabularNumbers>
                  {formula}
                </Text>
              </VStack>
              <HStack gap={10}>
                <VStack gap={1}>
                  <Text type="supporting" color="secondary">
                    Raw · every call
                  </Text>
                  <Text type="display-3" color="secondary" hasTabularNumbers>
                    {pct(report.rawReturnPct)}
                  </Text>
                </VStack>
                <VStack gap={1}>
                  <Text type="supporting" color="secondary">
                    Proven · only calls with a proof from that day
                  </Text>
                  <Text type="display-3" hasTabularNumbers>
                    {pct(report.provenReturnPct)}
                  </Text>
                </VStack>
              </HStack>
            </HStack>
            <EquityChart
              equity={report.equity}
              steps={run.steps?.length ? run.steps : report.equity.map((p) => p.simDate)}
              endDate={run.steps?.length ? addDays(run.steps[run.steps.length - 1], benchmark?.stepDays ?? 7) : undefined}
              startValue={startValue}
              height={260}
              money={money}
            />
          </div>
        </section>

        {(recos.length > 0 || why) && (
          <VStack gap={3}>
            <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
              <Heading level={2}>What to change</Heading>
              {why && <Text color="secondary">Why it lost: {why}</Text>}
            </HStack>
            <Table<RecoRow>
              data={recos.map((r) => ({ ...r }))}
              idKey="title"
              columns={[
                { key: "title", header: "Patch", width: proportional(1), renderCell: (r) => <Text weight="semibold">{r.title}</Text> },
                {
                  key: "estimatedFlips",
                  header: "Could flip",
                  width: pixel(120),
                  align: "end",
                  renderCell: (r) => <Text hasTabularNumbers>≈ {int(r.estimatedFlips)}</Text>,
                },
                { key: "patch", header: "", width: pixel(260), align: "end", renderCell: (r) => <ApplyButton agentId={report.agentId} reco={r} /> },
              ]}
              emptyState={<EmptyState isCompact title="Nothing to change" />}
            />
          </VStack>
        )}

        <Certificate report={report} recorded={source === "recorded"} />

        <Text type="supporting" color="secondary" hasTabularNumbers>
          Cost {smallUsd(report.cost.totalUsd)} · {report.creditsCharged ? `${int(report.creditsCharged)} credits charged` : "not billed"}
        </Text>
      </VStack>
    </main>
  );
}
