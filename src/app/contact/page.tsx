/** Contact (owner: SHOW). Funds and enterprise reach out here; messages are stored privately on the server. */
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { ContactForm } from "./ContactForm";

export const metadata = { title: "Reach out — HINDSIGHT" };

export default function ContactPage() {
  return (
    <main className="shell">
      <VStack gap={8} style={{ maxWidth: 560 }}>
        <VStack gap={2}>
          <Heading level={1}>Reach out</Heading>
          <Text color="secondary">Funds and enterprise: private benchmarks on your own universe, private runs, SLA.</Text>
        </VStack>
        <ContactForm />
      </VStack>
    </main>
  );
}
