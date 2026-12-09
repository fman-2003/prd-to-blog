import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

const mocks = vi.hoisted(() => ({ exchangeCodeForSession: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { exchangeCodeForSession: mocks.exchangeCodeForSession } }),
}));

const get = (query: string) => GET(new NextRequest(`https://app.test/auth/callback${query}`));

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("GET /auth/callback", () => {
  it("swaps a valid code for a session and goes to the dashboard", async () => {
    mocks.exchangeCodeForSession.mockResolvedValue({ error: null });

    const response = await get("?code=abc");

    expect(mocks.exchangeCodeForSession).toHaveBeenCalledWith("abc");
    expect(response.headers.get("location")).toBe("https://app.test/");
  });

  it("sends an expired or used link back to sign in with an error", async () => {
    mocks.exchangeCodeForSession.mockResolvedValue({ error: { message: "expired" } });
    const response = await get("?code=old");
    expect(response.headers.get("location")).toBe("https://app.test/login?error=link");
  });

  it("handles a missing code", async () => {
    const response = await get("");
    expect(mocks.exchangeCodeForSession).not.toHaveBeenCalled();
    expect(response.headers.get("location")).toBe("https://app.test/login?error=link");
  });

  it("never redirects to a URL from the query (no open redirect)", async () => {
    mocks.exchangeCodeForSession.mockResolvedValue({ error: null });
    const response = await get("?code=abc&next=https://evil.test&redirect_to=//evil.test");
    expect(new URL(response.headers.get("location")!).host).toBe("app.test");
  });
});
