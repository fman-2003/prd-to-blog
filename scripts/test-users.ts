// Shared helpers for the check-* scripts: temporary users and PASS/FAIL output.
import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;

export const admin = createClient(url, process.env.SUPABASE_SECRET_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

export const TEST_PRD =
  "A test PRD that is long enough to pass the database length check for this script.";

let failures = 0;

export function check(name: string, passed: boolean, detail = "") {
  if (!passed) failures++;
  console.log(
    `${passed ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`,
  );
}

export function assertAllPassed() {
  if (failures > 0) throw new Error(`${failures} check(s) failed`);
}

// Creates a confirmed user and returns a client signed in as them.
// The magic-link token is exchanged directly, so no email is sent.
export async function signedInUser(
  label: string,
): Promise<{ id: string; db: SupabaseClient }> {
  const email = `rls-test-${label}-${randomUUID().slice(0, 8)}@example.com`;
  const { data: created, error } = await admin.auth.admin.createUser({
    email,
    email_confirm: true,
  });
  if (error) throw error;

  const { data: link, error: linkError } = await admin.auth.admin.generateLink({
    type: "magiclink",
    email,
  });
  if (linkError) throw linkError;

  const db = createClient(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error: verifyError } = await db.auth.verifyOtp({
    token_hash: link.properties.hashed_token,
    type: "magiclink",
  });
  if (verifyError) throw verifyError;
  return { id: created.user.id, db };
}

// Deleting a user also deletes their runs and steps (on delete cascade).
export async function deleteUsers(ids: string[]) {
  for (const id of ids) await admin.auth.admin.deleteUser(id);
  console.log(`cleaned up ${ids.length} test users`);
}

export function runChecks(main: () => Promise<void>) {
  main()
    .then(assertAllPassed)
    .catch((error) => {
      console.error(error instanceof Error ? error.message : error);
      process.exit(1);
    });
}
