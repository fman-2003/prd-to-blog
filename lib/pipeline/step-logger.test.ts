import { describe, expect, it } from "vitest";
import { RejectedOutputError } from "@/lib/ai/client";
import { argsOf, fakeSupabase, type Query } from "@/test/fake-supabase";
import { usage } from "@/test/fixtures";
import { withStepLogging, type PipelineContext } from "./step-logger";

function setup(insertError?: { message: string }) {
  const fake = fakeSupabase((query) =>
    query.table === "run_steps" && query.method === "insert"
      ? { data: insertError ? null : { id: "step-1" }, error: insertError ?? null }
      : {},
  );
  const ctx: PipelineContext = { db: fake.db, runId: "run-1", userId: "user-1" };
  // The update that finished the step (the last update of run_steps).
  const finished = () =>
    argsOf(fake.calls.filter((q: Query) => q.table === "run_steps" && q.method === "update").at(-1)!, "update")![0] as Record<string, unknown>;
  return { ...fake, ctx, finished };
}

describe("withStepLogging", () => {
  it("logs a running step and moves the run to this stage", async () => {
    const { ctx, calls } = setup();

    await withStepLogging(ctx, "writer", 2, { revision: true }, async () => ({ data: "ok", usage, model: "m" }));

    const insert = calls.find((q) => q.method === "insert")!;
    expect(argsOf(insert, "insert")![0]).toEqual({
      run_id: "run-1",
      user_id: "user-1",
      agent: "writer",
      attempt: 2,
      input: { revision: true },
      status: "running",
    });
    const stage = calls.find((q) => q.table === "runs")!;
    expect(argsOf(stage, "update")![0]).toEqual({ current_stage: "writer" });
    expect(argsOf(stage, "eq")).toEqual(["id", "run-1"]);
  });

  it("saves output, model, tokens and time when the step succeeds", async () => {
    const { ctx, finished } = setup();

    const result = await withStepLogging(ctx, "researcher", 1, {}, async () => ({ data: { x: 1 }, usage, model: "m" }));

    expect(result.data).toEqual({ x: 1 });
    expect(finished()).toMatchObject({
      status: "completed",
      output: { x: 1 },
      model: "m",
      input_tokens: usage.inputTokens,
      output_tokens: usage.outputTokens,
    });
    expect(finished().duration_ms).toEqual(expect.any(Number));
    expect(finished().finished_at).toEqual(expect.any(String));
  });

  it("saves the live text before the step is marked done", async () => {
    const { ctx, calls } = setup();

    await withStepLogging(ctx, "writer", 1, {}, async (live) => {
      live.output("Hello");
      return { data: "ok", usage, model: "m" };
    });

    const updates = calls
      .filter((q) => q.table === "run_steps" && q.method === "update")
      .map((q) => argsOf(q, "update")![0] as Record<string, unknown>);
    expect(updates[0]).toEqual({ live_text: "▸ Output\nHello" });
    expect(updates.at(-1)!.status).toBe("completed");
  });

  it("records a failed step and throws the error on", async () => {
    const { ctx, finished } = setup();

    await expect(
      withStepLogging(ctx, "writer", 1, {}, async () => {
        throw new Error("API down");
      }),
    ).rejects.toThrow("API down");

    expect(finished()).toMatchObject({
      status: "failed",
      output: { error: "API down" },
      model: null,
      input_tokens: 0,
      output_tokens: 0,
    });
  });

  it("keeps the spent tokens of a rejected answer", async () => {
    const { ctx, finished } = setup();

    await expect(
      withStepLogging(ctx, "style_editor", 1, {}, async () => {
        throw new RejectedOutputError("markers changed", usage, "m");
      }),
    ).rejects.toThrow("markers changed");

    expect(finished()).toMatchObject({ status: "failed", model: "m", input_tokens: usage.inputTokens });
  });

  it("does not run the step when it can't be logged", async () => {
    const { ctx } = setup({ message: "permission denied" });
    let ran = false;

    await expect(
      withStepLogging(ctx, "writer", 1, {}, async () => {
        ran = true;
        return { data: "ok", usage, model: "m" };
      }),
    ).rejects.toThrow("Could not log the writer step: permission denied");
    expect(ran).toBe(false);
  });
});
