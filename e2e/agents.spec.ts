import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { admin } from "./helpers";

// The option picked in one agent's toggle, e.g. picked(page, "Writer", "Quality").
function option(page: Page, agent: string, legend: string, label: string) {
  return page
    .getByRole("region", { name: agent })
    .getByRole("group", { name: legend })
    .getByRole("radio", { name: label });
}

test("shows the default settings to a new user", async ({ page }) => {
  await page.goto("/agents");

  await expect(option(page, "Researcher", "Quality", "Good")).toBeChecked();
  await expect(option(page, "Writer", "Effort", "High")).toBeChecked();
  await expect(option(page, "Fact-checker", "Quality", "Better")).toBeChecked();
  await expect(page.getByRole("region", { name: "Style editor" })).toContainText("Fixed: Good, low effort");
});

test("saves new settings for this user", async ({ page, user }) => {
  await page.goto("/agents");

  // The radios are visually hidden; their labels are what users click.
  await page.getByRole("region", { name: "Writer" }).getByText("Better", { exact: true }).click();
  await page.getByRole("region", { name: "Writer" }).getByText("Medium", { exact: true }).click();
  await page.getByRole("button", { name: "Save changes" }).click();

  await expect(page.getByRole("status")).toHaveText("Saved. Your next run uses these settings.");
  await expect(option(page, "Writer", "Quality", "Better")).toBeChecked();

  // Still there after a reload, and stored in the database for this user.
  await page.reload();
  await expect(option(page, "Writer", "Quality", "Better")).toBeChecked();
  await expect(option(page, "Writer", "Effort", "Medium")).toBeChecked();
  await expect(option(page, "Researcher", "Quality", "Good")).toBeChecked();

  const { data } = await admin.from("agent_settings").select("agent, model, effort").eq("user_id", user.id);
  expect(data).toContainEqual({ agent: "writer", model: "opus", effort: "medium" });
  expect(data).toHaveLength(3);
});

test("the toggles work from the keyboard", async ({ page }) => {
  await page.goto("/agents");
  const good = option(page, "Writer", "Quality", "Good");

  await good.focus();
  await page.keyboard.press("ArrowRight");

  await expect(good).not.toBeChecked();
  await expect(option(page, "Writer", "Quality", "Better")).toBeChecked();
});
