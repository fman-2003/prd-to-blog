import { defineConfig, devices } from "@playwright/test";

// End-to-end tests: a real browser against the real app, database and auth.
// Run with: npm run test:e2e   (see e2e/README.md)

// Supabase keys come from .env.local, like the app. In CI they are set as
// environment variables instead, so a missing file is fine.
try {
  process.loadEnvFile(".env.local");
} catch {}

// Set E2E_BASE_URL to test an app that is already running (for example a
// preview deployment). Otherwise Playwright builds and starts one on port 3100.
const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:3100";

export default defineConfig({
  testDir: "./e2e",
  // Each test gets its own new user, so tests can run side by side. More
  // than 2 at once made pages slow enough (every page reads Supabase) for
  // tests to time out now and then.
  fullyParallel: true,
  workers: 2,
  retries: process.env.CI ? 1 : 0,
  forbidOnly: Boolean(process.env.CI),
  timeout: 60_000,
  expect: { timeout: 20_000 },
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        // A production build, the same as what gets deployed.
        command: "npm run build && npm run start -- --port 3100",
        url: baseURL,
        reuseExistingServer: !process.env.CI,
        timeout: 300_000,
      },
});
