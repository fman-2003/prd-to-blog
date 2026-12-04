import "server-only";
import { cache } from "react";
import { STUCK_AFTER_MINUTES } from "@/lib/runs";
import { createAdminClient } from "@/lib/supabase/admin";

// Marks this user's runs as failed if they stopped making progress, for
// example because the server restarted or hit its time limit mid-run.
// Every step updates the run, so updated_at shows the last progress.
// Uses the secret key (users can't update runs), always scoped to one user.
// cache(): the layout and the page both call this while rendering one
// request; it runs once and the second call reuses the result. Outside a
// render (a Server Action, a script) it simply runs.
export const failStuckRuns = cache(async function failStuckRuns(
  userId: string,
): Promise<void> {
  const db = createAdminClient();
  const cutoff = new Date(
    Date.now() - STUCK_AFTER_MINUTES * 60_000,
  ).toISOString();

  const { data: stuck, error } = await db
    .from("runs")
    .update({
      status: "failed",
      current_stage: null,
      error: `The run stopped making progress for ${STUCK_AFTER_MINUTES} minutes and was cancelled. Please try again.`,
    })
    .eq("user_id", userId)
    .in("status", ["queued", "running"])
    .lt("updated_at", cutoff)
    .select("id");
  if (error) throw new Error(`Could not clean up stuck runs: ${error.message}`);
  if (!stuck?.length) return;

  await db
    .from("run_steps")
    .update({
      status: "failed",
      output: { error: "The run was cancelled." },
      finished_at: new Date().toISOString(),
    })
    .in(
      "run_id",
      stuck.map((run) => run.id),
    )
    .eq("status", "running");
});
