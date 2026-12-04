import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  RejectedOutputError,
  type AgentResult,
  type LiveSink,
} from "@/lib/ai/client";
import type { AgentName } from "@/lib/runs";
import { LiveText } from "./live-text";

export type PipelineContext = {
  db: SupabaseClient; // secret-key client: the pipeline writes rows users can't
  runId: string;
  userId: string;
};

// Runs one agent step and records it in run_steps: input, output, tokens, time,
// or the error. Every node is wrapped in this, so the history is never skipped.
// While the step runs, what the agent generates is saved to live_text.
export async function withStepLogging<T>(
  ctx: PipelineContext,
  agent: AgentName,
  attempt: number,
  input: Record<string, unknown>,
  step: (live: LiveSink) => Promise<AgentResult<T>>,
): Promise<AgentResult<T>> {
  const startedAt = Date.now();

  const [{ data: row, error }] = await Promise.all([
    ctx.db
      .from("run_steps")
      .insert({
        run_id: ctx.runId,
        user_id: ctx.userId,
        agent,
        attempt,
        input,
        status: "running",
      })
      .select("id")
      .single(),
    ctx.db.from("runs").update({ current_stage: agent }).eq("id", ctx.runId),
  ]);
  if (error)
    throw new Error(`Could not log the ${agent} step: ${error.message}`);

  const live = new LiveText(async (text) => {
    const { error } = await ctx.db
      .from("run_steps")
      .update({ live_text: text })
      .eq("id", row.id);
    if (error) throw new Error(error.message);
  });

  const finish = (fields: Record<string, unknown>) =>
    ctx.db
      .from("run_steps")
      .update({
        ...fields,
        duration_ms: Date.now() - startedAt,
        finished_at: new Date().toISOString(),
      })
      .eq("id", row.id);

  try {
    const result = await step(live);
    // The last live text is saved before the status changes, so the page
    // never shows a finished step with half its text.
    await live.close();
    await finish({
      status: "completed",
      output: result.data,
      model: result.model,
      input_tokens: result.usage.inputTokens,
      output_tokens: result.usage.outputTokens,
    });
    return result;
  } catch (error) {
    await live.close();
    const message = error instanceof Error ? error.message : String(error);
    const spent = error instanceof RejectedOutputError ? error : null;
    await finish({
      status: "failed",
      output: { error: message },
      model: spent?.model ?? null,
      input_tokens: spent?.usage.inputTokens ?? 0,
      output_tokens: spent?.usage.outputTokens ?? 0,
    });
    throw error;
  }
}
