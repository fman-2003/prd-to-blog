// Shared helpers for the e2e tests: temporary users and seeded runs.
// They use the Supabase secret key, so they only ever run on your machine or
// in CI, never in the app.
import { randomUUID } from "node:crypto";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import type { Cookie } from "@playwright/test";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
const baseURL = new URL(process.env.E2E_BASE_URL ?? "http://localhost:3100");

// Bypasses RLS: used to create users and put test data in place.
export const admin = createClient(url, process.env.SUPABASE_SECRET_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

export const TEST_PRD =
  "Offline mode lets mobile users keep working on trains and planes. Changes sync when the connection returns.";

export type TestUser = { id: string; email: string; cookies: Cookie[] };

// Creates a confirmed user and returns the session cookies the app would set
// after a magic-link sign in. No email is sent: the link's token is used
// directly, through the same @supabase/ssr library the app uses, so the
// cookies are in exactly the app's format.
export async function createUser(): Promise<TestUser> {
  const email = `e2e-${randomUUID().slice(0, 8)}@example.com`;
  const { data: created, error } = await admin.auth.admin.createUser({ email, email_confirm: true });
  if (error) throw error;

  const { data: link, error: linkError } = await admin.auth.admin.generateLink({ type: "magiclink", email });
  if (linkError) throw linkError;

  const jar = new Map<string, string>();
  const supabase = createServerClient(url, publishableKey, {
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (cookies) =>
        cookies.forEach(({ name, value }) => (value ? jar.set(name, value) : jar.delete(name))),
    },
  });
  const { error: verifyError } = await supabase.auth.verifyOtp({
    token_hash: link.properties.hashed_token,
    type: "magiclink",
  });
  if (verifyError) throw verifyError;
  if (jar.size === 0) throw new Error("Sign in did not set a session cookie");

  const cookies = [...jar].map(([name, value]) => ({
    name,
    value,
    domain: baseURL.hostname,
    path: "/",
    expires: -1,
    httpOnly: false,
    secure: baseURL.protocol === "https:",
    sameSite: "Lax" as const,
  }));
  return { id: created.user.id, email, cookies };
}

// Deleting a user also deletes their runs, steps and settings (on delete cascade).
export async function deleteUser(id: string) {
  await admin.auth.admin.deleteUser(id);
}

type RunRow = Record<string, unknown>;

// Puts a run (and optionally its steps) straight into the database, so the
// run pages can be tested without paying for real agent calls. Steps get
// start times one minute apart, in the order given.
export async function seedRun(userId: string, run: RunRow = {}, steps: RunRow[] = []): Promise<string> {
  const { data, error } = await admin
    .from("runs")
    .insert({ user_id: userId, prd_title: "Seeded run", prd_text: TEST_PRD, status: "completed", ...run })
    .select("id")
    .single();
  if (error) throw error;

  if (steps.length > 0) {
    const now = Date.now();
    const { error: stepError } = await admin.from("run_steps").insert(
      steps.map((step, index) => ({
        run_id: data.id,
        user_id: userId,
        agent: "researcher",
        status: "completed",
        input_tokens: 1000,
        output_tokens: 200,
        duration_ms: 5000,
        started_at: new Date(now - (steps.length - index) * 60_000).toISOString(),
        ...step,
      })),
      // Rows that leave out a column get its database default (attempt 1,
      // empty live text), not null.
      { defaultToNull: false },
    );
    if (stepError) throw stepError;
  }
  return data.id;
}

// The id of one of a run's steps, by agent and attempt.
export async function stepId(runId: string, agent: string, attempt = 1): Promise<string> {
  const { data, error } = await admin
    .from("run_steps")
    .select("id")
    .eq("run_id", runId)
    .eq("agent", agent)
    .eq("attempt", attempt)
    .single();
  if (error) throw error;
  return data.id;
}
