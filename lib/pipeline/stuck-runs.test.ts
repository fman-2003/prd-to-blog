import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { allArgsOf, argsOf, fakeSupabase, type Query, type Result } from "@/test/fake-supabase";
import { failStuckRuns } from "./stuck-runs";

const mocks = vi.hoisted(() => ({
  respond: ((): unknown => ({})) as (query: unknown) => unknown,
  calls: [] as unknown[],
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => {
    const fake = fakeSupabase((query) => mocks.respond(query) as Result);
    mocks.calls = fake.calls;
    return fake.db;
  },
}));

const calls = () => mocks.calls as Query[];

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-01-01T12:00:00Z"));
});
afterEach(() => vi.useRealTimers());

describe("failStuckRuns", () => {
  it("fails only this user's active runs with no progress for 15 minutes", async () => {
    mocks.respond = () => ({ data: [] });

    await failStuckRuns("user-1");

    const [query] = calls();
    expect(argsOf(query, "update")![0]).toMatchObject({ status: "failed", current_stage: null });
    expect(argsOf(query, "eq")).toEqual(["user_id", "user-1"]);
    expect(argsOf(query, "in")).toEqual(["status", ["queued", "running"]]);
    expect(argsOf(query, "lt")).toEqual(["updated_at", "2026-01-01T11:45:00.000Z"]);
  });

  it("does nothing more when no run is stuck", async () => {
    mocks.respond = () => ({ data: [] });
    await failStuckRuns("user-2");
    expect(calls()).toHaveLength(1);
  });

  it("also fails the running steps of stuck runs", async () => {
    mocks.respond = (q) => ((q as Query).table === "runs" ? { data: [{ id: "a" }, { id: "b" }] } : {});

    await failStuckRuns("user-3");

    const steps = calls()[1];
    expect(steps.table).toBe("run_steps");
    expect(argsOf(steps, "update")![0]).toMatchObject({ status: "failed" });
    expect(argsOf(steps, "in")).toEqual(["run_id", ["a", "b"]]);
    expect(allArgsOf(steps, "eq")).toEqual([["status", "running"]]);
  });

  it("throws on a database error", async () => {
    mocks.respond = () => ({ error: { message: "timeout" } });
    await expect(failStuckRuns("user-4")).rejects.toThrow("Could not clean up stuck runs: timeout");
  });
});
