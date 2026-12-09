import path from "node:path";
import { expect, test } from "./fixtures";
import { admin, seedRun, TEST_PRD } from "./helpers";

// These tests stop before a run is created, so no agent is called and
// nothing is spent. The full pipeline has its own opt-in test.

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

const submit = (page: import("@playwright/test").Page) =>
  page.getByRole("button", { name: "Create blog post" }).click();

test("the browser asks for a title and a PRD first", async ({ page }) => {
  await submit(page);
  const missing = await page.getByLabel("Title").evaluate((input: HTMLInputElement) => input.validity.valueMissing);
  expect(missing).toBe(true);
  await expect(page).toHaveURL("/");
});

test("the server rejects a PRD that is too short and keeps the text", async ({ page }) => {
  await page.getByLabel("Title").fill("Short one");
  await page.getByLabel("PRD").fill("Too short to be a PRD.");
  await submit(page);

  await expect(page.getByRole("main").getByRole("alert")).toHaveText("The PRD looks too short. Paste the full document.");
  await expect(page.getByLabel("Title")).toHaveValue("Short one");
  await expect(page.getByLabel("PRD")).toHaveValue("Too short to be a PRD.");
});

test("uploading a .md file fills in the form", async ({ page }) => {
  await page.getByLabel("Upload a .md or .txt file").setInputFiles(path.join(__dirname, "..", "fixtures", "sample-prd.md"));

  await expect(page.getByRole("status")).toHaveText("Loaded sample-prd.md");
  await expect(page.getByLabel("Title")).toHaveValue("sample-prd");
  await expect(page.getByLabel("PRD")).not.toHaveValue("");
});

test("uploading another kind of file is refused", async ({ page }) => {
  await page.getByLabel("Upload a .md or .txt file").setInputFiles({
    name: "spec.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.4"),
  });

  await expect(page.getByRole("main").getByRole("alert")).toHaveText("Use a .md or .txt file.");
  await expect(page.getByLabel("PRD")).toHaveValue("");
});

test("only one run at a time", async ({ page, user }) => {
  await seedRun(user.id, { status: "queued", prd_title: "Already queued" });

  await page.getByLabel("Title").fill("Second run");
  await page.getByLabel("PRD").fill(TEST_PRD);
  await submit(page);

  await expect(page.getByRole("main").getByRole("alert")).toHaveText("You already have a run in progress. Wait for it to finish.");
  const { count } = await admin.from("runs").select("id", { count: "exact", head: true }).eq("user_id", user.id);
  expect(count).toBe(1);
});

test("at most 10 runs per 24 hours", async ({ page, user }) => {
  await admin.from("runs").insert(
    Array.from({ length: 10 }, (_, index) => ({
      user_id: user.id,
      prd_title: `Earlier run ${index}`,
      prd_text: TEST_PRD,
      status: "completed",
    })),
  );

  await page.getByLabel("Title").fill("Eleventh run");
  await page.getByLabel("PRD").fill(TEST_PRD);
  await submit(page);

  await expect(page.getByRole("main").getByRole("alert")).toHaveText(/limit of 10 runs per 24 hours/);
});
