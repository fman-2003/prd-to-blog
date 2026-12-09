import { beforeEach, describe, expect, it, vi } from "vitest";
import { sendMagicLink, signOut } from "./auth";

const mocks = vi.hoisted(() => ({
  origin: "https://app.test" as string | null,
  signInWithOtp: vi.fn(),
  signOut: vi.fn(),
}));
vi.mock("next/headers", () => ({
  headers: async () => new Headers(mocks.origin ? { origin: mocks.origin } : {}),
}));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`redirect:${url}`);
  },
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { signInWithOtp: mocks.signInWithOtp, signOut: mocks.signOut } }),
}));

const form = (email: string) => {
  const data = new FormData();
  data.set("email", email);
  return data;
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  mocks.origin = "https://app.test";
  mocks.signInWithOtp.mockResolvedValue({ error: null });
});

describe("sendMagicLink", () => {
  it("sends a link that comes back to this site's callback", async () => {
    const result = await sendMagicLink({}, form("  ada@example.com "));

    expect(result).toEqual({ message: "Check your email for a sign-in link." });
    expect(mocks.signInWithOtp).toHaveBeenCalledWith({
      email: "ada@example.com",
      options: { emailRedirectTo: "https://app.test/auth/callback" },
    });
  });

  it("rejects an invalid email without calling Supabase", async () => {
    const result = await sendMagicLink({}, form("not-an-email"));

    expect(result).toEqual({ error: "Enter a valid email address.", values: { email: "not-an-email" } });
    expect(mocks.signInWithOtp).not.toHaveBeenCalled();
  });

  it("refuses a request with no Origin header", async () => {
    mocks.origin = null;
    const result = await sendMagicLink({}, form("ada@example.com"));
    expect(result.error).toMatch(/Could not send the link/);
    expect(mocks.signInWithOtp).not.toHaveBeenCalled();
  });

  it("gives the same message for every Supabase error, so emails can't be probed", async () => {
    mocks.signInWithOtp.mockResolvedValue({ error: { message: "Signups not allowed for otp" } });
    const result = await sendMagicLink({}, form("ada@example.com"));
    expect(result.error).toBe("Could not send the link. Wait a minute and try again.");
  });
});

describe("signOut", () => {
  it("ends the session and goes to the sign-in page", async () => {
    await expect(signOut()).rejects.toThrow("redirect:/login");
    expect(mocks.signOut).toHaveBeenCalled();
  });
});
