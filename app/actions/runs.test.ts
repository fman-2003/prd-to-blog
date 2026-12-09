import { beforeEach, describe, expect, it, vi } from "vitest";
import { argsOf, fakeSupabase, type Query, type Result } from "@/test/fake-supabase";
import { DAILY_RUN_LIMIT } from "@/lib/runs";
import { createRun } from "./runs";

// Functional test of the createRun Server Action: real validation and flow,
// with the user, database, pipeline and Next.js helpers faked.
const mocks = vi.hoisted(() => ({
  requireUser: vi.fn(),
  failStuckRuns: vi.fn(),
  startPipeline: vi.fn(),
  afterTasks: [] as (() => Promise<void>)[],
  respond: ((): unknown => ({})) as (query: unknown) => unknown,
  calls: [] as unknown[],
}));
vi.mock("@/lib/auth", () => ({ requireUser: mocks.requireUser }));
vi.mock("@/lib/pipeline/stuck-runs", () => ({ failStuckRuns: mocks.failStuckRuns }));
vi.mock("@/lib/pipeline/start", () => ({ startPipeline: mocks.startPipeline }));
vi.mock("next/server", () => ({ after: (task: () => Promise<void>) => mocks.afterTasks.push(task) }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`redirect:${url}`);
  },
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => {
    const fake = fakeSupabase((query) => mocks.respond(query) as Result);
    mocks.calls = fake.calls;
    return fake.db;
  },
}));

const PRD = "A product requirement document that is comfortably longer than fifty characters.";

function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

const validForm = () => form({ title: "Offline mode", prdText: PRD });

// The database: how many runs today, and what the insert returns.
function database({ count = 0, countError = null as unknown, insert = { data: { id: "run-1" } } as Result } = {}) {
  mocks.respond = (query) => {
    const q = query as Query;
    if (q.method === "select") return { count, error: countError };
    if (q.method === "insert") return insert;
    return {};
  };
}

const insertQuery = () => (mocks.calls as Query[]).find((q) => q.method === "insert");

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  mocks.afterTasks.length = 0;
  mocks.calls = [];
  mocks.requireUser.mockResolvedValue({ id: "user-1", email: "a@b.c" });
  mocks.failStuckRuns.mockResolvedValue(undefined);
  mocks.startPipeline.mockResolvedValue({});
  database();
});

describe("createRun", () => {
  it("saves a queued run for the signed-in user and opens its page", async () => {
    await expect(createRun({}, validForm())).rejects.toThrow("redirect:/runs/run-1");

    expect(argsOf(insertQuery()!, "insert")![0]).toEqual({
      user_id: "user-1",
      prd_title: "Offline mode",
      prd_text: PRD,
    });
  });

  it("starts the pipeline only after the response", async () => {
    await createRun({}, validForm()).catch(() => {});

    expect(mocks.startPipeline).not.toHaveBeenCalled();
    await mocks.afterTasks[0]();
    expect(mocks.startPipeline).toHaveBeenCalledWith("run-1");
  });

  it("does not crash the request when the pipeline fails later", async () => {
    mocks.startPipeline.mockRejectedValue(new Error("Claude down"));
    await createRun({}, validForm()).catch(() => {});
    await expect(mocks.afterTasks[0]()).resolves.toBeUndefined();
  });

  it("ignores a user_id sent in the form", async () => {
    const data = validForm();
    data.set("user_id", "someone-else");
    await createRun({}, data).catch(() => {});
    expect(argsOf(insertQuery()!, "insert")![0]).toMatchObject({ user_id: "user-1" });
  });

  it("returns the validation message and keeps what was typed", async () => {
    const result = await createRun({}, form({ title: "T", prdText: "too short" }));

    expect(result).toEqual({
      error: "The PRD looks too short. Paste the full document.",
      values: { title: "T", prdText: "too short" },
    });
    expect(mocks.calls).toEqual([]);
  });

  it("stops at the daily limit", async () => {
    database({ count: DAILY_RUN_LIMIT });

    const result = await createRun({}, validForm());

    expect(result.error).toMatch(/limit of 10 runs per 24 hours/);
    expect(insertQuery()).toBeUndefined();
  });

  it("explains when a run is already in progress", async () => {
    database({ insert: { data: null, error: { message: "duplicate", code: "23505" } } });

    const result = await createRun({}, validForm());

    expect(result.error).toBe("You already have a run in progress. Wait for it to finish.");
    expect(mocks.afterTasks).toHaveLength(0);
  });

  it("hides database details behind a general message", async () => {
    database({ insert: { data: null, error: { message: "relation runs does not exist" } } });

    const result = await createRun({}, validForm());

    expect(result.error).toBe("Could not save the run. Please try again.");
    expect(result.values?.title).toBe("Offline mode");
  });

  it("does not insert when the stuck-run cleanup fails", async () => {
    mocks.failStuckRuns.mockRejectedValue(new Error("timeout"));

    const result = await createRun({}, validForm());

    expect(result.error).toBe("Could not save the run. Please try again.");
    expect(insertQuery()).toBeUndefined();
  });

  it("does not insert when today's runs can't be counted", async () => {
    database({ countError: { message: "timeout" } });
    const result = await createRun({}, validForm());
    expect(result.error).toBe("Could not save the run. Please try again.");
    expect(insertQuery()).toBeUndefined();
  });

  it("requires a signed-in user before reading the form", async () => {
    mocks.requireUser.mockRejectedValue(new Error("redirect:/login"));
    await expect(createRun({}, validForm())).rejects.toThrow("redirect:/login");
    expect(mocks.calls).toEqual([]);
  });
});
