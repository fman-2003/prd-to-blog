import "server-only";
import { loadAgentSettings } from "@/lib/agent-settings";
import { sourceMarkers } from "@/lib/agents/sources";
import type { FinalArticle } from "@/lib/runs";
import { createAdminClient } from "@/lib/supabase/admin";
import { buildGraph } from "./graph";
import type { PipelineContext } from "./step-logger";

// Runs the agent graph for one queued run and saves the result.
export async function startPipeline(runId: string): Promise<FinalArticle> {
  const db = createAdminClient();

  // Claim the run: only a queued run moves to running, so it can't run twice.
  const { data: run, error } = await db
    .from("runs")
    .update({ status: "running", error: null })
    .eq("id", runId)
    .eq("status", "queued")
    .select("id, user_id, prd_text")
    .maybeSingle();
  if (error) throw new Error(`Could not start run: ${error.message}`);
  if (!run) throw new Error("Run not found, or it is not queued");

  const ctx: PipelineContext = { db, runId, userId: run.user_id };

  try {
    // Read once, here: changing settings mid-run only affects the next run.
    const settings = await loadAgentSettings(db, run.user_id);
    const state = await buildGraph(ctx, settings).invoke({
      prdText: run.prd_text,
    });

    const finalDraft = state.finalDraft ?? state.draft;
    if (!finalDraft || !state.research) {
      throw new Error("The pipeline finished without a draft");
    }

    // List only the sources the article actually cites.
    const cited = new Set(sourceMarkers(finalDraft.markdown));
    const article: FinalArticle = {
      ...finalDraft,
      sources: state.research.sources.filter((source) => cited.has(source.id)),
      unresolvedClaims: state.factCheck?.problems ?? [],
    };
    await finishRun(ctx, {
      status: "completed",
      final_article: article,
      revision_count: state.revisionCount,
    });
    return article;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await finishRun(ctx, { status: "failed", error: message });
    throw error;
  }
}

// Saves the outcome plus token totals summed from the logged steps.
async function finishRun(
  ctx: PipelineContext,
  fields: Record<string, unknown>,
) {
  const { data: steps } = await ctx.db
    .from("run_steps")
    .select("input_tokens, output_tokens")
    .eq("run_id", ctx.runId);

  const totals = (steps ?? []).reduce(
    (sum, step) => ({
      total_input_tokens: sum.total_input_tokens + step.input_tokens,
      total_output_tokens: sum.total_output_tokens + step.output_tokens,
    }),
    { total_input_tokens: 0, total_output_tokens: 0 },
  );

  await ctx.db
    .from("runs")
    .update({ ...fields, ...totals, current_stage: null })
    .eq("id", ctx.runId);
}
