import { NextRequest, NextResponse } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { redirectWithSession, updateSession } from "./proxy";

type CookieMethods = {
  getAll: () => unknown[];
  setAll: (cookies: { name: string; value: string; options?: object }[], headers: Record<string, string>) => void;
};

// A fake Supabase server client. `signIn` decides what getClaims returns, and
// `refresh` lets a test act as Supabase writing refreshed cookies.
const mocks = vi.hoisted(() => ({
  claims: null as object | null,
  refresh: null as null | ((cookies: CookieMethods) => void),
}));
vi.mock("@supabase/ssr", () => ({
  createServerClient: (_url: string, _key: string, { cookies }: { cookies: CookieMethods }) => ({
    auth: {
      getClaims: async () => {
        mocks.refresh?.(cookies);
        return { data: mocks.claims ? { claims: mocks.claims } : null };
      },
    },
  }),
}));

const request = () => new NextRequest("https://app.test/runs");

beforeEach(() => {
  mocks.claims = null;
  mocks.refresh = null;
});

describe("updateSession", () => {
  it("reports a signed-in user", async () => {
    mocks.claims = { sub: "u1" };
    await expect(updateSession(request())).resolves.toMatchObject({ isSignedIn: true });
  });

  it("reports a visitor without a session", async () => {
    await expect(updateSession(request())).resolves.toMatchObject({ isSignedIn: false });
  });

  it("puts refreshed cookies and no-cache headers on the response", async () => {
    mocks.claims = { sub: "u1" };
    mocks.refresh = (cookies) =>
      cookies.setAll([{ name: "sb-token", value: "fresh" }], { "cache-control": "private, no-store" });

    const { response } = await updateSession(request());

    expect(response.cookies.get("sb-token")?.value).toBe("fresh");
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });
});

describe("redirectWithSession", () => {
  it("keeps refreshed cookies and cache headers on the redirect", () => {
    const from = NextResponse.next();
    from.cookies.set("sb-token", "fresh");
    from.headers.set("cache-control", "private, no-store");
    from.headers.set("x-other", "dropped");

    const redirect = redirectWithSession(new URL("https://app.test/login"), from);

    expect(redirect.status).toBe(307);
    expect(redirect.headers.get("location")).toBe("https://app.test/login");
    expect(redirect.cookies.get("sb-token")?.value).toBe("fresh");
    expect(redirect.headers.get("cache-control")).toBe("private, no-store");
    expect(redirect.headers.get("x-other")).toBeNull();
  });
});
