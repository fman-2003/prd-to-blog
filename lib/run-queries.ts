import "server-only";
import { cache } from "react";
import { requireUser } from "@/lib/auth";
import { failStuckRuns } from "@/lib/pipeline/stuck-runs";
import {
  RunIdSchema,
  type RunDetail,
  type RunStep,
  type RunSummary,
} from "@/lib/runs";
import { createClient } from "@/lib/supabase/server";

// Reads run data as the signed-in user, so RLS only returns their own rows.
// The user_id filters also let Postgres use the indexes. Stuck runs are
// cleaned up first, so a dead run never shows as "running" forever.

// The last 20 runs. The sidebar shows the first few and the /runs page all
// of them; cache() makes both share one query when they render together.
export const getRecentRuns = cache(async (): Promise<RunSummary[]> => {
  const user = await requireUser();
  await failStuckRuns(user.id);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("runs")
    .select("id, prd_title, status, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(20);
  if (error) throw new Error(`Could not load runs: ${error.message}`);
  return data as RunSummary[];
});

// Returns null when the id is malformed or the run isn't this user's.
export async function getRun(
  id: string,
): Promise<{ run: RunDetail; steps: RunStep[] } | null> {
  if (!RunIdSchema.safeParse(id).success) return null;

  const user = await requireUser();
  await failStuckRuns(user.id);
  const supabase = await createClient();
  const [runResult, stepsResult] = await Promise.all([
    supabase
      .from("runs")
      .select(
        "id, prd_title, status, created_at, current_stage, revision_count, final_article, error, total_input_tokens, total_output_tokens",
      )
      .eq("id", id)
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("run_steps")
      .select(
        "id, agent, attempt, status, output, live_text, duration_ms, input_tokens, output_tokens, started_at",
      )
      .eq("run_id", id)
      .eq("user_id", user.id)
      .order("started_at"),
  ]);

  if (runResult.error) throw new Error(`Could not load run: ${runResult.error.message}`);
  if (stepsResult.error) throw new Error(`Could not load steps: ${stepsResult.error.message}`);
  if (!runResult.data) return null;

  return {
    run: runResult.data as RunDetail,
    steps: (stepsResult.data ?? []) as RunStep[],
  };
}
