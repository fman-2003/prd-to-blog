import { beforeEach, describe, expect, it, vi } from "vitest";
import { argsOf, fakeSupabase, type Query, type Result } from "@/test/fake-supabase";
import { saveAgentSettings } from "./agent-settings";

const mocks = vi.hoisted(() => ({
  requireUser: vi.fn(),
  refresh: vi.fn(),
  respond: ((): unknown => ({})) as (query: unknown) => unknown,
  calls: [] as unknown[],
}));
vi.mock("@/lib/auth", () => ({ requireUser: mocks.requireUser }));
vi.mock("next/cache", () => ({ refresh: mocks.refresh }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => {
    const fake = fakeSupabase((query) => mocks.respond(query) as Result);
    mocks.calls = fake.calls;
    return fake.db;
  },
}));

const filled = {
  "researcher.model": "better",
  "researcher.effort": "medium",
  "writer.model": "good",
  "writer.effort": "high",
  "fact_checker.model": "better",
  "fact_checker.effort": "high",
};

function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  mocks.requireUser.mockResolvedValue({ id: "user-1", email: null });
  mocks.respond = () => ({});
  mocks.calls = [];
});

describe("saveAgentSettings", () => {
  it("upserts one row per agent for the signed-in user", async () => {
    const result = await saveAgentSettings({}, form(filled));

    expect(result).toEqual({ message: "Saved. Your next run uses these settings.", values: filled });
    const [query] = mocks.calls as Query[];
    expect(query.table).toBe("agent_settings");
    expect(argsOf(query, "upsert")).toEqual([
      [
        { user_id: "user-1", agent: "researcher", model: "opus", effort: "medium" },
        { user_id: "user-1", agent: "writer", model: "sonnet", effort: "high" },
        { user_id: "user-1", agent: "fact_checker", model: "opus", effort: "high" },
      ],
      { onConflict: "user_id,agent" },
    ]);
    expect(mocks.refresh).toHaveBeenCalled();
  });

  it("rejects a value that is not on the list, without saving", async () => {
    const result = await saveAgentSettings({}, form({ ...filled, "writer.effort": "max" }));

    expect(result.error).toBe("Pick a quality and an effort for every agent.");
    expect(result.values?.["writer.effort"]).toBe("max");
    expect(mocks.calls).toEqual([]);
  });

  it("rejects a form with a missing agent", async () => {
    const partial: Record<string, string> = { ...filled };
    delete partial["fact_checker.model"];
    const result = await saveAgentSettings({}, form(partial));
    expect(result.error).toBeDefined();
  });

  it("shows a general message when the database fails", async () => {
    mocks.respond = () => ({ error: { message: "permission denied" } });

    const result = await saveAgentSettings({}, form(filled));

    expect(result.error).toBe("Could not save your settings. Please try again.");
    expect(mocks.refresh).not.toHaveBeenCalled();
  });

  it("requires a signed-in user", async () => {
    mocks.requireUser.mockRejectedValue(new Error("redirect:/login"));
    await expect(saveAgentSettings({}, form(filled))).rejects.toThrow("redirect:/login");
  });
});
