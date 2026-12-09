import path from "node:path";
import { expect, test } from "./fixtures";

// The whole product, for real: a PRD goes in, four Claude agents run, and a
// fact-checked article comes out. It calls the Anthropic API, so it costs
// money and takes a few minutes. It only runs when asked:
//   E2E_FULL_PIPELINE=1 npm run test:e2e -- full-pipeline
test.skip(!process.env.E2E_FULL_PIPELINE, "Set E2E_FULL_PIPELINE=1 to run the real (paid) pipeline.");

test("a PRD becomes a fact-checked article", async ({ page }) => {
  test.setTimeout(7 * 60_000);

  await page.goto("/");
  await page.getByLabel("Upload a .md or .txt file").setInputFiles(path.join(__dirname, "..", "fixtures", "sample-prd.md"));
  await expect(page.getByRole("status")).toHaveText("Loaded sample-prd.md");
  await page.getByRole("button", { name: "Create blog post" }).click();

  // Straight to the run page, which follows the agents live.
  await expect(page).toHaveURL(/\/runs\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("region", { name: "Agents" }).getByText("Live", { exact: true })).toBeVisible();

  // A run must finish within 5 minutes (maxDuration).
  const article = page.getByRole("region").filter({ has: page.getByRole("button", { name: "Copy markdown" }) });
  await expect(article).toBeVisible({ timeout: 6 * 60_000 });
  await expect(page.getByRole("region", { name: "Fact check" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Activity" }).getByText("Style editor")).toBeVisible();
});
