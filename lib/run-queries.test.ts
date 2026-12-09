import { beforeEach, describe, expect, it, vi } from "vitest";
import { allArgsOf, argsOf, fakeSupabase, type Query, type Result } from "@/test/fake-supabase";
import { getRecentRuns, getRun } from "./run-queries";

const RUN_ID = "6f1c2b4e-8a3d-4c2f-9b1a-0d2e3f4a5b6c";

const mocks = vi.hoisted(() => ({
  requireUser: vi.fn(),
  failStuckRuns: vi.fn(),
  respond: ((): unknown => ({})) as (query: unknown) => unknown,
  calls: [] as unknown[],
}));
vi.mock("@/lib/auth", () => ({ requireUser: mocks.requireUser }));
vi.mock("@/lib/pipeline/stuck-runs", () => ({ failStuckRuns: mocks.failStuckRuns }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => {
    const fake = fakeSupabase((query) => mocks.respond(query) as Result);
    mocks.calls = fake.calls;
    return fake.db;
  },
}));

const calls = () => mocks.calls as Query[];

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireUser.mockResolvedValue({ id: "user-1", email: "a@b.c" });
  mocks.failStuckRuns.mockResolvedValue(undefined);
});

describe("getRecentRuns", () => {
  it("cleans up stuck runs, then reads this user's newest 20", async () => {
    const runs = [{ id: "r1", prd_title: "T", status: "completed", created_at: "x" }];
    mocks.respond = () => ({ data: runs });

    await expect(getRecentRuns()).resolves.toEqual(runs);

    expect(mocks.failStuckRuns).toHaveBeenCalledWith("user-1");
    const [query] = calls();
    expect(argsOf(query, "eq")).toEqual(["user_id", "user-1"]);
    expect(argsOf(query, "order")).toEqual(["created_at", { ascending: false }]);
    expect(argsOf(query, "limit")).toEqual([20]);
  });

  it("throws on a database error", async () => {
    mocks.respond = () => ({ error: { message: "boom" } });
    await expect(getRecentRuns()).rejects.toThrow("Could not load runs: boom");
  });
});

describe("getRun", () => {
  it("returns null for a malformed id without touching the database", async () => {
    await expect(getRun("not-a-uuid")).resolves.toBeNull();
    expect(mocks.requireUser).not.toHaveBeenCalled();
  });

  it("returns null when the run is not this user's", async () => {
    mocks.respond = (q) => ((q as Query).table === "runs" ? { data: null } : { data: [] });
    await expect(getRun(RUN_ID)).resolves.toBeNull();
  });

  it("loads the run and its steps, both filtered by user", async () => {
    const run = { id: RUN_ID, prd_title: "T" };
    const steps = [{ id: "s1" }];
    mocks.respond = (q) => ((q as Query).table === "runs" ? { data: run } : { data: steps });

    await expect(getRun(RUN_ID)).resolves.toEqual({ run, steps });

    for (const query of calls()) {
      expect(allArgsOf(query, "eq")).toContainEqual(["user_id", "user-1"]);
    }
    const stepQuery = calls().find((q) => q.table === "run_steps")!;
    expect(argsOf(stepQuery, "order")).toEqual(["started_at"]);
  });

  it("throws when the steps can't be loaded", async () => {
    mocks.respond = (q) =>
      (q as Query).table === "runs" ? { data: { id: RUN_ID } } : { error: { message: "denied" } };
    await expect(getRun(RUN_ID)).rejects.toThrow("Could not load steps: denied");
  });
});
