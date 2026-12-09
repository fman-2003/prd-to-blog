import { expect, test } from "@playwright/test";
import { test as signedIn } from "./fixtures";

// A visitor with no session.
test.describe("signed out", () => {
  for (const path of ["/", "/runs", "/agents", "/runs/6f1c2b4e-8a3d-4c2f-9b1a-0d2e3f4a5b6c"]) {
    test(`${path} sends a visitor to sign in`, async ({ page }) => {
      await page.goto(path);
      await expect(page).toHaveURL("/login");
      await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
    });
  }

  test("the sign-in page has an email form", async ({ page }) => {
    await page.goto("/login");
    await expect(page).toHaveTitle("Sign In | PRD to Blog");
    await expect(page.getByLabel("Email")).toHaveAttribute("type", "email");
    await expect(page.getByRole("button", { name: "Send sign-in link" })).toBeEnabled();
  });

  test("the browser won't send an invalid email", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Email").fill("not-an-email");
    await page.getByRole("button", { name: "Send sign-in link" }).click();
    const valid = await page.getByLabel("Email").evaluate((input: HTMLInputElement) => input.validity.valid);
    expect(valid).toBe(false);
    await expect(page.getByRole("status")).toHaveCount(0);
  });

  test("a bad or used magic link comes back with an error", async ({ page }) => {
    await page.goto("/auth/callback?code=not-a-real-code");
    await expect(page).toHaveURL("/login?error=link");
    await expect(page.getByRole("main").getByRole("alert")).toHaveText(/invalid or expired/);
  });

  test("the callback never follows a redirect from the link", async ({ page }) => {
    await page.goto("/auth/callback?next=https://example.org");
    await expect(page).toHaveURL("/login?error=link");
  });

  test("pages send the security headers", async ({ request }) => {
    const response = await request.get("/login");
    const headers = response.headers();

    expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(headers["content-security-policy"]).toContain("object-src 'none'");
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["permissions-policy"]).toContain("camera=()");
  });
});

signedIn.describe("signed in", () => {
  signedIn("the sign-in page sends a signed-in user to the dashboard", async ({ page }) => {
    await page.goto("/login");
    await expect(page).toHaveURL("/");
    await expect(page.getByRole("heading", { name: "New run" })).toBeVisible();
  });

  signedIn("shows the account and signs out", async ({ page, user }) => {
    await page.goto("/");
    await expect(page.getByText(user.email)).toBeVisible();

    await page.getByRole("button", { name: "Sign out" }).click();

    await expect(page).toHaveURL("/login");
    await page.goto("/runs");
    await expect(page).toHaveURL("/login");
  });
});
