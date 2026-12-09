// Runs before every Vitest file.
import { afterEach } from "vitest";

// Component tests run in jsdom (a fake browser). Only those need the DOM
// helpers, so node tests don't pay to load them.
if (typeof window !== "undefined") {
  // Adds matchers like toBeInTheDocument() and toHaveAttribute().
  await import("@testing-library/jest-dom/vitest");
  const { cleanup } = await import("@testing-library/react");
  // Unmounts what a test rendered, so the next test starts with an empty page.
  afterEach(cleanup);
}
