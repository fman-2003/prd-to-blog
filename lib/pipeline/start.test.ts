import { beforeEach, describe, expect, it, vi } from "vitest";
import { allArgsOf, argsOf, fakeSupabase, type Query, type Result } from "@/test/fake-supabase";
import { draft, failedCheck, passedCheck, research } from "@/test/fixtures";
import { startPipeline } from "./start";

// The graph and the database are faked; startPipeline's own logic is real.
const mocks = vi.hoisted(() => ({
  invoke: vi.fn(),
  buildGraph: vi.fn(),
  loadAgentSettings: vi.fn(),
  respond: ((): unknown => ({})) as (query: unknown) => unknown,
  calls: [] as unknown[],
}));
vi.mock("./graph", () => ({ buildGraph: mocks.buildGraph }));
vi.mock("@/lib/agent-settings", () => ({ loadAgentSettings: mocks.loadAgentSettings }));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => {
    const fake = fakeSupabase((query) => mocks.respond(query) as Result);
    mocks.calls = fake.calls;
    return fake.db;
  },
}));

const queuedRun = { id: "run-1", user_id: "user-1", prd_text: "PRD" };
const settings = { researcher: {}, writer: {}, fact_checker: {} };

// Answers: the claim of the run, then the steps' token counts.
function database({ run = queuedRun as unknown, claimError = null as unknown } = {}) {
  mocks.respond = (query) => {
    const q = query as Query;
    if (q.table === "runs" && argsOf(q, "maybeSingle")) return { data: run, error: claimError };
    if (q.table === "run_steps") {
      return { data: [{ input_tokens: 100, output_tokens: 10 }, { input_tokens: 50, output_tokens: 5 }] };
    }
    return {};
  };
}

// The final update of the run (status, article, totals).
const finalUpdate = () => {
  const updates = (mocks.calls as Query[]).filter((q) => q.table === "runs" && q.method === "update");
  return argsOf(updates.at(-1)!, "update")![0] as Record<string, unknown>;
};

beforeEach(() => {
  vi.clearAllMocks();
  database();
  mocks.loadAgentSettings.mockResolvedValue(settings);
  mocks.buildGraph.mockReturnValue({ invoke: mocks.invoke });
});

describe("startPipeline", () => {
  it("only claims a queued run, so a run can't start twice", async () => {
    mocks.invoke.mockResolvedValue({ research, draft, factCheck: passedCheck, revisionCount: 0 });

    await startPipeline("run-1");

    const claim = (mocks.calls as Query[])[0];
    expect(argsOf(claim, "update")![0]).toEqual({ status: "running", error: null });
    expect(allArgsOf(claim, "eq")).toEqual([
      ["id", "run-1"],
      ["status", "queued"],
    ]);
  });

  it("fails when the run is missing or already started", async () => {
    database({ run: null });
    await expect(startPipeline("run-1")).rejects.toThrow("not queued");
    expect(mocks.invoke).not.toHaveBeenCalled();
  });

  it("runs the graph with the user's settings", async () => {
    mocks.invoke.mockResolvedValue({ research, draft, factCheck: passedCheck, revisionCount: 0 });

    await startPipeline("run-1");

    expect(mocks.loadAgentSettings).toHaveBeenCalledWith(expect.anything(), "user-1");
    expect(mocks.buildGraph).toHaveBeenCalledWith(
      expect.objectContaining({ runId: "run-1", userId: "user-1" }),
      settings,
    );
    expect(mocks.invoke).toHaveBeenCalledWith({ prdText: "PRD" });
  });

  it("saves the edited article with only the cited sources and the token totals", async () => {
    const finalDraft = { ...draft, markdown: "Only one source [S2]." };
    mocks.invoke.mockResolvedValue({ research, draft, finalDraft, factCheck: passedCheck, revisionCount: 1 });

    const article = await startPipeline("run-1");

    expect(article.markdown).toBe("Only one source [S2].");
    expect(article.sources.map((source) => source.id)).toEqual(["S2"]);
    expect(finalUpdate()).toMatchObject({
      status: "completed",
      revision_count: 1,
      current_stage: null,
      total_input_tokens: 150,
      total_output_tokens: 15,
    });
  });

  it("falls back to the checked draft and keeps unresolved problems", async () => {
    mocks.invoke.mockResolvedValue({ research, draft, factCheck: failedCheck, revisionCount: 2 });

    const article = await startPipeline("run-1");

    expect(article.title).toBe(draft.title);
    expect(article.unresolvedClaims).toEqual(failedCheck.problems);
  });

  it("marks the run failed and saves the error when the graph throws", async () => {
    mocks.invoke.mockRejectedValue(new Error("Claude is down"));

    await expect(startPipeline("run-1")).rejects.toThrow("Claude is down");
    expect(finalUpdate()).toMatchObject({ status: "failed", error: "Claude is down", current_stage: null });
  });

  it("fails when the graph ends without a draft", async () => {
    mocks.invoke.mockResolvedValue({ research, revisionCount: 0 });

    await expect(startPipeline("run-1")).rejects.toThrow("without a draft");
    expect(finalUpdate().status).toBe("failed");
  });
});
