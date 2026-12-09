import { expect, test } from "./fixtures";

test("the sidebar moves between the main pages", async ({ page }) => {
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Main" });
  await expect(nav.getByRole("link", { name: "New run" })).toHaveAttribute("aria-current", "page");

  await nav.getByRole("link", { name: "Runs" }).click();
  await expect(page).toHaveURL("/runs");
  await expect(page.getByRole("heading", { level: 1, name: "Runs" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Runs" })).toHaveAttribute("aria-current", "page");

  await nav.getByRole("link", { name: "Agents" }).click();
  await expect(page).toHaveURL("/agents");
  await expect(page.getByRole("heading", { level: 1, name: "Agents" })).toBeVisible();

  await nav.getByRole("link", { name: "New run" }).click();
  await expect(page).toHaveURL("/");
});

test("the dashboard explains how a run works", async ({ page }) => {
  await page.goto("/");
  const guide = page.getByRole("complementary", { name: "How a run works" });
  for (const agent of ["Researcher", "Writer", "Fact-checker", "Style editor"]) {
    await expect(guide.getByText(agent, { exact: true })).toBeVisible();
  }
  await expect(guide).toContainText("Limit: 10 runs per 24 hours.");
});

test("an unknown page shows not found with a way back", async ({ page }) => {
  const response = await page.goto("/no-such-page");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();

  await page.getByRole("link", { name: "Back to dashboard" }).click();
  await expect(page).toHaveURL("/");
});

test("the skip link jumps to the content", async ({ page }) => {
  await page.goto("/runs");
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Skip to content" });
  await expect(skip).toBeFocused();
  await skip.press("Enter");
  await expect(page.locator("#content")).toBeFocused();
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("the menu button opens and closes the sidebar", async ({ page }) => {
    await page.goto("/");
    const runsLink = page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Runs" });
    await expect(runsLink).toBeHidden();

    await page.getByRole("button", { name: "Open menu" }).click();
    await expect(runsLink).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(runsLink).toBeHidden();

    await page.getByRole("button", { name: "Open menu" }).click();
    await runsLink.click();
    await expect(page).toHaveURL("/runs");
    await expect(runsLink).toBeHidden();
  });
});
