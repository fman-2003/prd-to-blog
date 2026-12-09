import { expect, test } from "./fixtures";
import { admin, seedRun, stepId } from "./helpers";
import { draft, failedCheck, passedCheck, research } from "../test/fixtures";

// A finished run with one revision: the first draft failed the fact check,
// the second passed. The article text tries a script injection, which must
// never run.
async function seedCompletedRun(userId: string) {
  return seedRun(
    userId,
    {
      prd_title: "Offline mode",
      status: "completed",
      revision_count: 1,
      total_input_tokens: 6000,
      total_output_tokens: 1200,
      final_article: {
        ...draft,
        markdown:
          "Offline mode is here [S1].\n\n<script>alert('xss')</script>\n\n<img src=x onerror=\"alert('xss')\">\n\nSee [the docs](https://example.com/docs).",
        sources: [research.sources[0]],
        unresolvedClaims: ["unsupported: Saves 3 hours a day"],
      },
    },
    [
      { agent: "researcher", output: research },
      { agent: "writer", output: draft },
      { agent: "fact_checker", output: failedCheck },
      { agent: "writer", attempt: 2, output: draft },
      { agent: "fact_checker", attempt: 2, output: passedCheck },
      { agent: "style_editor", output: { ...draft, changes: ["Tightened the intro"] } },
    ],
  );
}

test("a finished run shows its stats, article, fact check and activity", async ({ page, user }) => {
  // Any alert() means injected script ran.
  const dialogs: string[] = [];
  page.on("dialog", (dialog) => {
    dialogs.push(dialog.message());
    void dialog.dismiss();
  });
  const id = await seedCompletedRun(user.id);

  await page.goto(`/runs/${id}`);

  await expect(page.getByRole("heading", { level: 1, name: "Offline mode" })).toBeVisible();
  await expect(page.getByRole("main").getByText("completed", { exact: true }).first()).toBeVisible();

  // Stats: summed from the six steps.
  await expect(page.getByRole("definition").filter({ hasText: "Finished" })).toBeVisible();
  await expect(page.getByRole("definition").filter({ hasText: "1 of 2" })).toBeVisible();
  await expect(page.getByRole("definition").filter({ hasText: "7,200" })).toBeVisible();
  await expect(page.getByRole("definition").filter({ hasText: "30.0s" })).toBeVisible();

  // The article: markers link to the sources; raw HTML is not rendered.
  const articleSection = page.getByRole("region", { name: "Work offline" });
  await expect(articleSection.getByRole("link", { name: "[S1]" })).toHaveAttribute("href", "#source-S1");
  await expect(articleSection.getByRole("link", { name: "Source A" })).toHaveAttribute("rel", "noopener noreferrer nofollow");
  await expect(articleSection.getByRole("link", { name: "the docs" })).toHaveAttribute("target", "_blank");
  await expect(articleSection.locator("article script, article img")).toHaveCount(0);
  await expect(articleSection.getByRole("note")).toContainText("unsupported: Saves 3 hours a day");

  // The fact check shows the last attempt.
  const claims = page.getByRole("region", { name: "Fact check" });
  await expect(claims).toContainText("Passed");
  await expect(claims).toContainText("on attempt 2");

  // The agent graph: the writer ran twice, the loop is counted.
  const agents = page.getByRole("region", { name: "Agents" });
  await expect(agents.getByText("×2")).toHaveCount(2); // writer and fact-checker
  await expect(agents.getByText("Live", { exact: true })).toHaveCount(0);

  // Activity: every attempt, and its output when opened.
  const activity = page.getByRole("region", { name: "Activity" });
  await expect(activity.getByText("Writer · attempt 2")).toBeVisible();
  await activity.getByText("Style editor").click();
  await expect(activity.getByText("Tightened the intro")).toBeVisible();

  expect(dialogs).toEqual([]);
});

test("the article can be copied and downloaded as markdown", async ({ page, user, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const id = await seedCompletedRun(user.id);
  await page.goto(`/runs/${id}`);

  await page.getByRole("button", { name: "Copy markdown" }).click();
  await expect(page.getByText("Copied", { exact: true })).toBeVisible();
  // The Windows clipboard turns \n into \r\n, so line endings are evened out.
  const copied = (await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, "\n");
  expect(copied).toMatch(/^# Work offline\n/);
  expect(copied).toContain("## Sources\n\n- [S1] Source A: https://example.com/a");

  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download .md" }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe("work-offline.md");
});

test("clicking an agent shows it in the console", async ({ page, user }) => {
  const id = await seedRun(user.id, {}, [
    { agent: "researcher", output: research, live_text: "▸ Output\nResearch notes here" },
    { agent: "writer", output: draft },
  ]);
  await page.goto(`/runs/${id}`);

  // The last agent that ran is shown first.
  await expect(page.getByRole("region", { name: "Writer output" })).toBeVisible();

  await page.getByRole("button", { name: /^Researcher/ }).click();
  const panel = page.getByRole("region", { name: "Researcher output" });
  await expect(panel).toContainText("2 sources found");
  await expect(panel.getByLabel("Researcher live log")).toContainText("Research notes here");
});

test("a failed run says why and offers a new run", async ({ page, user }) => {
  const id = await seedRun(user.id, { status: "failed", error: "Claude declined this request" }, [
    { agent: "researcher", status: "failed", output: { error: "Claude declined this request" } },
  ]);

  await page.goto(`/runs/${id}`);

  await expect(page.getByRole("main").getByRole("alert")).toContainText("This run failed: Claude declined this request");
  await expect(page.getByRole("definition").filter({ hasText: "Stopped" })).toBeVisible();
  await page.getByRole("link", { name: "Start a new run" }).click();
  await expect(page).toHaveURL("/");
});

test("a run that stopped making progress is marked failed", async ({ page, user }) => {
  const twentyMinutesAgo = new Date(Date.now() - 20 * 60_000).toISOString();
  const id = await seedRun(
    user.id,
    { status: "running", current_stage: "writer", updated_at: twentyMinutesAgo },
    [{ agent: "writer", status: "running" }],
  );

  await page.goto(`/runs/${id}`);

  await expect(page.getByRole("main").getByRole("alert")).toContainText("stopped making progress");
  const { data } = await admin.from("run_steps").select("status").eq("id", await stepId(id, "writer"));
  expect(data?.[0].status).toBe("failed");
});
