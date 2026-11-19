"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { readFields, type FormState } from "@/lib/forms";
import { createClient } from "@/lib/supabase/server";

const EmailSchema = z.email("Enter a valid email address.");

export async function sendMagicLink(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = readFields(formData, ["email"]);
  const parsed = EmailSchema.safeParse(values.email.trim());
  if (!parsed.success) return { error: parsed.error.issues[0].message, values };

  // Next.js already rejects Server Action calls whose Origin doesn't match the host.
  // Supabase also only redirects to URLs on its allow list.
  const origin = (await headers()).get("origin");
  if (!origin) return { error: "Could not send the link. Please try again.", values };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email: parsed.data,
    options: { emailRedirectTo: `${origin}/auth/callback` },
  });

  if (error) {
    console.error("sendMagicLink failed", error.message);
    // Same message for every failure, so the form doesn't reveal which emails exist.
    return { error: "Could not send the link. Wait a minute and try again.", values };
  }
  return { message: "Check your email for a sign-in link." };
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
