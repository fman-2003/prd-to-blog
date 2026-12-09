import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL(".", import.meta.url)),
      // Tests run on the server side, so server-only should be a no-op here.
      "server-only": fileURLToPath(new URL("./node_modules/server-only/empty.js", import.meta.url)),
    },
  },
  test: {
    // Unit and functional tests. Component tests (.test.tsx) pick the
    // browser-like jsdom environment with a comment on their first line.
    include: ["**/*.test.ts", "**/*.test.tsx"],
    // e2e/ is for Playwright (npm run test:e2e), not Vitest.
    exclude: ["node_modules/**", ".next/**", "e2e/**"],
    setupFiles: ["./test/setup.ts"],
    // Fake env values, so modules that read them at import time load.
    // Nothing in a unit test talks to the real services.
    env: {
      NEXT_PUBLIC_SUPABASE_URL: "https://test.supabase.co",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "test-publishable-key",
      SUPABASE_SECRET_KEY: "test-secret-key",
      ANTHROPIC_API_KEY: "test-anthropic-key",
    },
  },
});
