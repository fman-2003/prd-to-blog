import { beforeEach, describe, expect, it, vi } from "vitest";
import { getCurrentUser, requireUser } from "./auth";

const mocks = vi.hoisted(() => ({
  getClaims: vi.fn(),
  // Next's redirect() throws to stop rendering; the fake does the same.
  redirect: vi.fn((url: string) => {
    throw new Error(`redirect:${url}`);
  }),
}));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getClaims: mocks.getClaims } }),
}));

beforeEach(() => vi.clearAllMocks());

describe("getCurrentUser", () => {
  it("returns the verified user id and email", async () => {
    mocks.getClaims.mockResolvedValue({ data: { claims: { sub: "u1", email: "a@b.c" } } });
    await expect(getCurrentUser()).resolves.toEqual({ id: "u1", email: "a@b.c" });
  });

  it("returns null without a valid session", async () => {
    mocks.getClaims.mockResolvedValue({ data: null, error: new Error("invalid JWT") });
    await expect(getCurrentUser()).resolves.toBeNull();
  });

  it("gives a null email when the token has none", async () => {
    mocks.getClaims.mockResolvedValue({ data: { claims: { sub: "u1" } } });
    await expect(getCurrentUser()).resolves.toEqual({ id: "u1", email: null });
  });
});

describe("requireUser", () => {
  it("redirects to the sign-in page when nobody is signed in", async () => {
    mocks.getClaims.mockResolvedValue({ data: { claims: {} } });
    await expect(requireUser()).rejects.toThrow("redirect:/login");
  });

  it("returns the user when signed in", async () => {
    mocks.getClaims.mockResolvedValue({ data: { claims: { sub: "u2", email: "x@y.z" } } });
    await expect(requireUser()).resolves.toEqual({ id: "u2", email: "x@y.z" });
    expect(mocks.redirect).not.toHaveBeenCalled();
  });
});
