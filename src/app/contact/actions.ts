"use server";

import { saveContact, type ContactState } from "./store";

export async function sendContact(_prev: ContactState, form: FormData): Promise<ContactState> {
  return saveContact(form);
}
