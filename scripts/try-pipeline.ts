// Runs all four agents on a queued run and prints each step.
// Usage: npm run agent scripts/try-pipeline.ts <runId>
import { maxCost } from "@/lib/ai/models";
import { createAdminClient } from "@/lib/supabase/admin";
import { startPipeline } from "@/lib/pipeline/start";

async function main() {
  const runId = process.argv[2];
  if (!runId)
    throw new Error("Usage: npm run agent scripts/try-pipeline.ts <runId>");

  const started = Date.now();
  let failed: unknown = null;
  let article: Awaited<ReturnType<typeof startPipeline>> | null = null;
  try {
    article = await startPipeline(runId);
  } catch (error) {
    failed = error;
  }

  // Print what was logged, whether the run worked or not.
  const db = createAdminClient();
  const { data: steps } = await db
    .from("run_steps")
    .select(
      "agent, attempt, status, model, duration_ms, input_tokens, output_tokens, output",
    )
    .eq("run_id", runId)
    .order("started_at");

  let inTokens = 0;
  let outTokens = 0;
  let cost = 0;
  console.log("\nSteps:");
  for (const step of steps ?? []) {
    const seconds = ((step.duration_ms ?? 0) / 1000).toFixed(1);
    const stepCost = maxCost(step.model ?? "", step.input_tokens, step.output_tokens);
    inTokens += step.input_tokens;
    outTokens += step.output_tokens;
    cost += stepCost;
    const note =
      step.status === "failed" ? `  error: ${step.output?.error}` : "";
    console.log(
      `  ${step.agent} #${step.attempt}  ${step.status}  ${step.model ?? "-"}  ${seconds}s  ${step.input_tokens} in / ${step.output_tokens} out  $${stepCost.toFixed(2)}${note}`,
    );
  }

  // Prices per model are in lib/ai/models.ts. Cache reads cost less, so this is an upper bound.
  console.log(
    `\nTotal: ${((Date.now() - started) / 1000).toFixed(0)}s, ${inTokens} in / ${outTokens} out, about $${cost.toFixed(2)} at most`,
  );

  if (failed) throw failed;
  if (!article) return;

  console.log(
    `\n# ${article.title}\n\n> ${article.metaDescription}\n\n${article.markdown}\n`,
  );
  console.log("Sources:");
  for (const source of article.sources)
    console.log(`  [${source.id}] ${source.title} - ${source.url}`);
  console.log(
    `\nUnresolved claims: ${article.unresolvedClaims.length ? "\n  " + article.unresolvedClaims.join("\n  ") : "none"}`,
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
