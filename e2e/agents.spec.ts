import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { admin } from "./helpers";

// The option picked in one agent's toggle, e.g. picked(page, "Writer", "Model").
function option(page: Page, agent: string, legend: string, label: string) {
  return page
    .getByRole("region", { name: agent })
    .getByRole("group", { name: legend })
    .getByRole("radio", { name: label });
}

test("shows the default settings to a new user", async ({ page }) => {
  await page.goto("/agents");

  await expect(option(page, "Researcher", "Model", "Sonnet")).toBeChecked();
  await expect(option(page, "Writer", "Effort", "High")).toBeChecked();
  await expect(option(page, "Fact-checker", "Model", "Opus")).toBeChecked();
  await expect(page.getByRole("region", { name: "Style editor" })).toContainText("Fixed: Sonnet, low effort");
});

test("saves new settings for this user", async ({ page, user }) => {
  await page.goto("/agents");

  // The radios are visually hidden; their labels are what users click.
  await page.getByRole("region", { name: "Writer" }).getByText("Opus", { exact: true }).click();
  await page.getByRole("region", { name: "Writer" }).getByText("Medium", { exact: true }).click();
  await page.getByRole("button", { name: "Save changes" }).click();

  await expect(page.getByRole("status")).toHaveText("Saved. Your next run uses these settings.");
  await expect(option(page, "Writer", "Model", "Opus")).toBeChecked();

  // Still there after a reload, and stored in the database for this user.
  await page.reload();
  await expect(option(page, "Writer", "Model", "Opus")).toBeChecked();
  await expect(option(page, "Writer", "Effort", "Medium")).toBeChecked();
  await expect(option(page, "Researcher", "Model", "Sonnet")).toBeChecked();

  const { data } = await admin.from("agent_settings").select("agent, model, effort").eq("user_id", user.id);
  expect(data).toContainEqual({ agent: "writer", model: "opus", effort: "medium" });
  expect(data).toHaveLength(3);
});

test("the toggles work from the keyboard", async ({ page }) => {
  await page.goto("/agents");
  const sonnet = option(page, "Writer", "Model", "Sonnet");

  await sonnet.focus();
  await page.keyboard.press("ArrowRight");

  await expect(sonnet).not.toBeChecked();
  await expect(option(page, "Writer", "Model", "Opus")).toBeChecked();
});
