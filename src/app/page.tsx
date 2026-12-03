/** Home (owner: SHOW): one sentence, one button, the benchmarks, the recorded runs. */
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { ArchiveAscii } from "./_components/ArchiveAscii";
import { Benchmarks } from "./_components/Benchmarks";
import { RecordedRuns } from "./_components/RecordedRuns";

export default function Home() {
  return (
    <main className="shell">
      <VStack gap={10}>
        <section className="aura home-aura">
          <VStack gap={6} maxWidth={720}>
            <Heading level={1} type="display-1" textWrap="balance">
              Send your agent back in time. See if it wins without cheating.
            </Heading>
            <Text type="large" color="secondary">
              It only sees the web as it was. Every call needs a proof from that day.
            </Text>
            <span>
              <Button variant="primary" size="lg" label="Watch a real run" href="/runs/demo" />
            </span>
          </VStack>
          <div className="glass home-glass">
            <ArchiveAscii />
          </div>
        </section>
        <Benchmarks />
        <RecordedRuns />
        <Text type="supporting" color="secondary">
          Keenable Time Machine · CREEM · Verda · boat
        </Text>
      </VStack>
    </main>
  );
}
