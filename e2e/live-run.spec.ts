import { expect, test } from "./fixtures";
import { admin, seedRun, stepId } from "./helpers";
import { draft, passedCheck, research } from "../test/fixtures";

// The run page follows a run live over Supabase Realtime. The test plays the
// pipeline's part: it writes to the database with the secret key, the way
// the agents do, and the open page must update without a reload.
test("the run page updates live as the agents work", async ({ page, user }) => {
  const id = await seedRun(user.id, { status: "running", current_stage: "writer" }, [
    { agent: "researcher", output: research },
    { agent: "writer", status: "running", duration_ms: null, input_tokens: 0, output_tokens: 0 },
  ]);
  const writerStep = await stepId(id, "writer");

  await page.goto(`/runs/${id}`);
  const agents = page.getByRole("region", { name: "Agents" });
  await expect(agents.getByText("Live", { exact: true })).toBeVisible();
  await expect(page.getByRole("region", { name: "Writer output" })).toBeVisible();

  // Give the page a moment to join the Realtime channel, so this change
  // arrives over the websocket rather than in the first render.
  await page.waitForTimeout(3000);
  await admin.from("run_steps").update({ live_text: "▸ Output\nThe writer is typing live" }).eq("id", writerStep);
  await expect(page.getByLabel("Writer live log")).toContainText("The writer is typing live");

  // The pipeline finishes: the writer step, then the rest of the run.
  await admin
    .from("run_steps")
    .update({ status: "completed", output: draft, duration_ms: 4000, input_tokens: 500, output_tokens: 100 })
    .eq("id", writerStep);
  await admin.from("run_steps").insert([
    { run_id: id, user_id: user.id, agent: "fact_checker", status: "completed", output: passedCheck },
    { run_id: id, user_id: user.id, agent: "style_editor", status: "completed", output: { ...draft, changes: [] } },
  ]);
  await admin
    .from("runs")
    .update({
      status: "completed",
      current_stage: null,
      final_article: { ...draft, sources: research.sources, unresolvedClaims: [] },
    })
    .eq("id", id);

  // No reload: the article appears and the Live marker goes away.
  await expect(page.getByRole("heading", { level: 2, name: "Work offline" })).toBeVisible({ timeout: 20_000 });
  await expect(agents.getByText("Live", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Fact check" })).toContainText("Passed");
});
