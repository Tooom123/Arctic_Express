"use client";

import { useActionState, useEffect, useState } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { TextArea } from "@astryxdesign/core/TextArea";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import { sendContact } from "./actions";
import type { ContactState } from "./store";

const EMPTY = { name: "", company: "", email: "", message: "" };

export function ContactForm() {
  const [state, action, pending] = useActionState<ContactState, FormData>(sendContact, { status: "idle" });
  const [v, setV] = useState(EMPTY);
  const set = (k: keyof typeof EMPTY) => (x: string) => setV((p) => ({ ...p, [k]: x }));

  useEffect(() => {
    if (state.status === "ok") setV(EMPTY);
  }, [state]);

  const err = (f: keyof typeof EMPTY) =>
    state.status === "error" && state.field === f ? { type: "error" as const, message: state.message } : undefined;

  return (
    <form action={action}>
      <VStack gap={5}>
        {state.status === "ok" && <Banner status="success" title="Thanks, your message is saved. We'll reply by email." />}
        {state.status === "error" && !state.field && <Banner status="error" title={state.message} />}
        <TextInput label="Name" htmlName="name" value={v.name} onChange={set("name")} isRequired autoComplete="name" status={err("name")} width="100%" />
        <TextInput
          label="Company"
          htmlName="company"
          value={v.company}
          onChange={set("company")}
          isOptional
          autoComplete="organization"
          status={err("company")}
          width="100%"
        />
        <TextInput
          label="Email"
          type="email"
          htmlName="email"
          value={v.email}
          onChange={set("email")}
          isRequired
          autoComplete="email"
          status={err("email")}
          width="100%"
        />
        <TextArea
          label="Message"
          htmlName="message"
          value={v.message}
          onChange={set("message")}
          isRequired
          rows={6}
          maxLength={4000}
          status={err("message")}
          width="100%"
        />
        {/* Honeypot for bots: hidden from people and assistive tech. */}
        <div aria-hidden="true" style={{ position: "absolute", left: -10000, width: 1, height: 1, overflow: "hidden" }}>
          <label>
            Website
            <input type="text" name="website" tabIndex={-1} autoComplete="off" defaultValue="" />
          </label>
        </div>
        <div>
          <Button type="submit" variant="primary" label="Send" isLoading={pending} />
        </div>
      </VStack>
    </form>
  );
}
