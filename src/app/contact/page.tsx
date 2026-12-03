/** Contact (owner: SHOW). Funds and enterprise reach out here; messages are stored privately on the server. */
import { VStack } from "@astryxdesign/core/VStack";
import { PageHeader } from "../_components/PageHeader";
import { ContactForm } from "./ContactForm";

export const metadata = { title: "Reach out — Creemable.ai" };

export default function ContactPage() {
  return (
    <main className="shell">
      <PageHeader
        page="Reach out"
        title="Talk to us about private benchmarks"
        subtitle="Funds and enterprise: benchmarks on your own universe, private runs, SLA."
      />
      <VStack style={{ maxWidth: 560 }}>
        <ContactForm />
      </VStack>
    </main>
  );
}
