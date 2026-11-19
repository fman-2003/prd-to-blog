// Dev only: queues a PRD file as a new run for the owner of the latest run,
// so the pipeline can be tested without the dashboard.
// Usage: npm run agent scripts/queue-run.ts fixtures/sample-prd.md
import { readFile } from "node:fs/promises";
import { basename } from "node:path";
import { createAdminClient } from "@/lib/supabase/admin";
import { NewRunSchema } from "@/lib/runs";

async function main() {
  const prdPath = process.argv[2];
  if (!prdPath) {
    throw new Error("Usage: npm run agent scripts/queue-run.ts <prd-file>");
  }

  // Same validation as the dashboard form.
  const input = NewRunSchema.parse({
    title: basename(prdPath).replace(/\.(md|txt)$/i, ""),
    prdText: await readFile(prdPath, "utf8"),
  });

  const db = createAdminClient();
  const { data: latest, error: findError } = await db
    .from("runs")
    .select("user_id")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (findError) throw findError;
  if (!latest)
    throw new Error("No runs yet. Submit one from the dashboard first.");

  const { data: run, error } = await db
    .from("runs")
    .insert({
      user_id: latest.user_id,
      prd_title: input.title,
      prd_text: input.prdText,
    })
    .select("id")
    .single();
  if (error) throw error;

  console.log(run.id);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
