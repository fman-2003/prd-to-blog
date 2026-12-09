import { NextRequest, NextResponse } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { config, proxy } from "./proxy";

// The session check is faked; the routing rules in proxy.ts are real.
const mocks = vi.hoisted(() => ({ signedIn: false }));
vi.mock("@/lib/supabase/proxy", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/supabase/proxy")>()),
  updateSession: async () => ({ response: NextResponse.next(), isSignedIn: mocks.signedIn }),
}));

const visit = (path: string) => proxy(new NextRequest(`https://app.test${path}`));
const location = (response: Response) => response.headers.get("location");

beforeEach(() => {
  mocks.signedIn = false;
});

describe("proxy", () => {
  it.each(["/", "/runs", "/runs/6f1c2b4e-8a3d-4c2f-9b1a-0d2e3f4a5b6c", "/agents"])(
    "sends a visitor on %s to sign in",
    async (path) => {
      expect(location(await visit(path))).toBe("https://app.test/login");
    },
  );

  it.each(["/login", "/auth/callback?code=x"])("lets a visitor open %s", async (path) => {
    expect(location(await visit(path))).toBeNull();
  });

  it("sends a signed-in user away from the sign-in page", async () => {
    mocks.signedIn = true;
    expect(location(await visit("/login"))).toBe("https://app.test/");
  });

  it("lets a signed-in user through", async () => {
    mocks.signedIn = true;
    expect(location(await visit("/runs"))).toBeNull();
  });

  it("does not treat a look-alike of /auth/ as public", async () => {
    expect(location(await visit("/authx"))).toBe("https://app.test/login");
  });
});

describe("proxy matcher", () => {
  const matcher = new RegExp(`^${config.matcher[0]}$`);

  it("skips static files and images", () => {
    expect(matcher.test("/_next/static/chunk.js")).toBe(false);
    expect(matcher.test("/favicon.ico")).toBe(false);
    expect(matcher.test("/logo.svg")).toBe(false);
  });

  it("runs on pages", () => {
    expect(matcher.test("/runs")).toBe(true);
    expect(matcher.test("/login")).toBe(true);
  });
});
