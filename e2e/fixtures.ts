import { test as base } from "@playwright/test";
import { createUser, deleteUser, type TestUser } from "./helpers";

// `test` for pages behind sign in. Every test gets a brand-new user, already
// signed in, so tests never see each other's runs or settings. The user (and
// everything they own) is deleted after the test.
export const test = base.extend<{ user: TestUser }>({
  user: async ({}, provide) => {
    const user = await createUser();
    await provide(user);
    await deleteUser(user.id);
  },
  page: async ({ page, user }, provide) => {
    await page.context().addCookies(user.cookies);
    await provide(page);
  },
});

export { expect } from "@playwright/test";
