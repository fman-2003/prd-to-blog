"use server";

import { after } from "next/server";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { readFields, type FormState } from "@/lib/forms";
import { startPipeline } from "@/lib/pipeline/start";
import { failStuckRuns } from "@/lib/pipeline/stuck-runs";
import { DAILY_RUN_LIMIT, NewRunSchema } from "@/lib/runs";
import { createClient } from "@/lib/supabase/server";

const UNIQUE_VIOLATION = "23505"; // Postgres error code

export async function createRun(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  // Server Actions are public endpoints: check the user here, not only in the proxy.
  const user = await requireUser();

  const values = readFields(formData, ["title", "prdText"]);
  const parsed = NewRunSchema.safeParse(values);
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message, values };
  }

  const failed = (message: string, error: unknown): FormState => {
    console.error(message, error);
    return { error: "Could not save the run. Please try again.", values };
  };

  const supabase = await createClient();
  const since = new Date(Date.now() - 24 * 60 * 60_000).toISOString();

  // Two checks that don't depend on each other, so Promise.all runs them at
  // the same time instead of one after the other:
  // - clean up dead runs, which would otherwise block new ones forever
  //   (turned into a value, so one failure doesn't hide the other result),
  // - count today's runs: each run costs money, so there is a daily cap.
  const [cleanupError, { count, error: countError }] = await Promise.all([
    failStuckRuns(user.id).then(
      () => null,
      (error: unknown) => error,
    ),
    supabase
      .from("runs")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .gte("created_at", since),
  ]);
  if (cleanupError) {
    return failed("createRun stuck-run cleanup failed", cleanupError);
  }
  if (countError) return failed("createRun count failed", countError);
  if ((count ?? 0) >= DAILY_RUN_LIMIT) {
    return {
      error: `You have reached the limit of ${DAILY_RUN_LIMIT} runs per 24 hours. Please try again later.`,
      values,
    };
  }

  // Runs as the user, so RLS only allows a queued run owned by them. The
  // database also allows only one active run per user (migration 0002).
  const { data: run, error } = await supabase
    .from("runs")
    .insert({
      user_id: user.id,
      prd_title: parsed.data.title,
      prd_text: parsed.data.prdText,
    })
    .select("id")
    .single();

  if (error?.code === UNIQUE_VIOLATION) {
    return {
      error: "You already have a run in progress. Wait for it to finish.",
      values,
    };
  }
  if (error) return failed("createRun insert failed", error);

  // Start the agents after the response is sent. The browser goes straight
  // to the run page and watches progress there.
  after(async () => {
    try {
      await startPipeline(run.id);
    } catch (pipelineError) {
      // startPipeline already saved the error on the run.
      console.error(`pipeline ${run.id} failed`, pipelineError);
    }
  });

  redirect(`/runs/${run.id}`);
}
