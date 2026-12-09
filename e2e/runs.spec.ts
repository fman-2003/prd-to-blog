import { expect, test } from "./fixtures";
import { createUser, deleteUser, seedRun } from "./helpers";

test("a new user sees an empty list with a way to start", async ({ page }) => {
  await page.goto("/runs");
  await expect(page.getByRole("heading", { name: "No runs yet" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Recent runs" })).toContainText("No runs yet.");

  await page.getByRole("link", { name: "Start a run" }).click();
  await expect(page).toHaveURL("/");
});

test("runs are listed newest first, with their status", async ({ page, user }) => {
  const hour = 60 * 60_000;
  await seedRun(user.id, { prd_title: "Oldest", status: "failed", created_at: new Date(Date.now() - 2 * hour).toISOString() });
  await seedRun(user.id, { prd_title: "Middle", status: "completed", created_at: new Date(Date.now() - hour).toISOString() });
  const newest = await seedRun(user.id, { prd_title: "Newest", status: "completed" });

  await page.goto("/runs");

  const list = page.getByRole("main").getByRole("listitem");
  await expect(list).toHaveCount(3);
  await expect(list.nth(0)).toContainText("Newest");
  await expect(list.nth(2)).toContainText("Oldest");
  await expect(list.nth(2)).toContainText("failed");

  // The sidebar's recent runs show the same runs.
  await expect(page.getByRole("navigation", { name: "Recent runs" }).getByRole("link")).toHaveCount(3);

  await list.nth(0).getByRole("link").click();
  await expect(page).toHaveURL(`/runs/${newest}`);
  await expect(page.getByRole("heading", { level: 1, name: "Newest" })).toBeVisible();
});

test("users never see each other's runs", async ({ page }) => {
  const other = await createUser();
  try {
    const theirs = await seedRun(other.id, { prd_title: "Someone else's secret run" });

    await page.goto("/runs");
    await expect(page.getByText("Someone else's secret run")).toHaveCount(0);

    // Guessing the id gives the same page as a run that doesn't exist.
    await page.goto(`/runs/${theirs}`);
    await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
    await expect(page.getByText("Someone else's secret run")).toHaveCount(0);
  } finally {
    await deleteUser(other.id);
  }
});

test("an unknown or malformed run id shows not found", async ({ page }) => {
  for (const id of ["6f1c2b4e-8a3d-4c2f-9b1a-0d2e3f4a5b6c", "not-a-uuid", "1%27%20or%201=1"]) {
    await page.goto(`/runs/${id}`);
    await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  }
});
