/**
 * Contact messages (owner: SHOW). Validates a submission and appends it as one JSON line to
 * data/private/contact.jsonl (gitignored). Never logs the message content.
 */
import { appendFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";

export type ContactState =
  | { status: "idle" }
  | { status: "ok" }
  | { status: "error"; message: string; field?: "name" | "company" | "email" | "message" };

const schema = z.object({
  name: z.string().trim().min(1, "Please enter your name.").max(120, "Name is too long (120 characters max)."),
  company: z.string().trim().max(120, "Company is too long (120 characters max)."),
  email: z
    .string()
    .trim()
    .min(1, "Please enter your email.")
    .max(200, "Email is too long (200 characters max).")
    .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Please enter a valid email."),
  message: z.string().trim().min(1, "Please write a message.").max(4000, "Message is too long (4,000 characters max)."),
});

const str = (v: FormDataEntryValue | null) => (typeof v === "string" ? v : "");

export function contactFile(): string {
  return join(process.cwd(), "data/private/contact.jsonl");
}

export async function saveContact(form: FormData): Promise<ContactState> {
  // Honeypot: real visitors never see or fill this field. Pretend success so bots do not retry.
  if (str(form.get("website")).trim()) return { status: "ok" };

  const parsed = schema.safeParse({
    name: str(form.get("name")),
    company: str(form.get("company")),
    email: str(form.get("email")),
    message: str(form.get("message")),
  });
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { status: "error", message: issue?.message ?? "Please check the form.", field: issue?.path[0] as never };
  }

  try {
    const file = contactFile();
    await mkdir(join(file, ".."), { recursive: true });
    await appendFile(file, JSON.stringify({ receivedAt: new Date().toISOString(), ...parsed.data }) + "\n", "utf8");
    return { status: "ok" };
  } catch (err) {
    console.error("contact: could not save a message", (err as NodeJS.ErrnoException)?.code ?? "unknown error");
    return { status: "error", message: "We could not save your message. Please try again in a minute." };
  }
}
