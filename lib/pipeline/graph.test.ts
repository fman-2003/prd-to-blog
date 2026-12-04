import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AgentSettings } from "@/lib/agent-settings";
import type { Draft, FactCheck, Research } from "@/lib/ai/schemas";
import { buildGraph } from "./graph";
import { MAX_REVISIONS } from "./state";
import type { PipelineContext } from "./step-logger";

// Fake agents and logging, so the graph runs without Claude or Supabase.
const agents = vi.hoisted(() => ({
  runResearcher: vi.fn(),
  runWriter: vi.fn(),
  runFactChecker: vi.fn(),
  runStyleEditor: vi.fn(),
}));
const logged = vi.hoisted(() => [] as string[]);

vi.mock("@/lib/agents/researcher", () => ({ runResearcher: agents.runResearcher }));
vi.mock("@/lib/agents/writer", () => ({ runWriter: agents.runWriter }));
vi.mock("@/lib/agents/fact-checker", () => ({ runFactChecker: agents.runFactChecker }));
vi.mock("@/lib/agents/style-editor", () => ({ runStyleEditor: agents.runStyleEditor }));
vi.mock("./step-logger", () => ({
  withStepLogging: (_ctx: unknown, agent: string, attempt: number, _input: unknown, step: () => unknown) => {
    logged.push(`${agent}#${attempt}`);
    return step();
  },
}));

const usage = { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 };
const result = <T>(data: T) => ({ data, usage, model: "test" });

const research: Research = { productSummary: "", keyFacts: [], audienceAngle: "", sources: [] };
const draft = (n: number): Draft => ({ title: `Draft ${n}`, metaDescription: "", markdown: `body ${n}` });
const check = (passed: boolean): FactCheck => ({
  claims: [],
  feedbackForWriter: passed ? "" : "fix it",
  passed,
  problems: passed ? [] : ["unsupported: x"],
});

const ctx = {} as PipelineContext;
// Each agent gets a different setting, so a mix-up shows in the test.
const settings: AgentSettings = {
  researcher: { model: "sonnet", effort: "medium" },
  writer: { model: "opus", effort: "high" },
  fact_checker: { model: "sonnet", effort: "high" },
};

beforeEach(() => {
  vi.clearAllMocks();
  logged.length = 0;
  agents.runResearcher.mockResolvedValue(result(research));
  let drafts = 0;
  agents.runWriter.mockImplementation(async () => result(draft(++drafts)));
  agents.runStyleEditor.mockImplementation(async (d: Draft) =>
    result({ ...d, title: `${d.title} (edited)`, changes: [] }),
  );
});

describe("pipeline graph", () => {
  it("runs each agent once when the first draft passes", async () => {
    agents.runFactChecker.mockResolvedValue(result(check(true)));

    const state = await buildGraph(ctx, settings).invoke({ prdText: "PRD" });

    expect(logged).toEqual(["researcher#1", "writer#1", "fact_checker#1", "style_editor#1"]);
    expect(state.revisionCount).toBe(0);
    expect(state.finalDraft?.title).toBe("Draft 1 (edited)");
  });

  it("gives each agent its own model and effort", async () => {
    agents.runFactChecker.mockResolvedValue(result(check(true)));

    await buildGraph(ctx, settings).invoke({ prdText: "PRD" });

    expect(agents.runResearcher.mock.calls[0][1]).toEqual(settings.researcher);
    expect(agents.runWriter.mock.calls[0][1]).toEqual(settings.writer);
    expect(agents.runFactChecker.mock.calls[0][3]).toEqual(settings.fact_checker);
  });

  it("sends a failing draft back to the writer with the feedback", async () => {
    agents.runFactChecker
      .mockResolvedValueOnce(result(check(false)))
      .mockResolvedValueOnce(result(check(true)));

    const state = await buildGraph(ctx, settings).invoke({ prdText: "PRD" });

    expect(logged).toEqual([
      "researcher#1",
      "writer#1",
      "fact_checker#1",
      "writer#2",
      "fact_checker#2",
      "style_editor#1",
    ]);
    expect(state.revisionCount).toBe(1);
    expect(state.finalDraft?.title).toBe("Draft 2 (edited)");

    const revision = agents.runWriter.mock.calls[1][0];
    expect(revision.previousDraft).toEqual(draft(1));
    expect(revision.feedback).toContain("unsupported: x");
  });

  it("stops after the maximum revisions and keeps the problems", async () => {
    agents.runFactChecker.mockResolvedValue(result(check(false)));

    const state = await buildGraph(ctx, settings).invoke({ prdText: "PRD" });

    expect(agents.runWriter).toHaveBeenCalledTimes(MAX_REVISIONS + 1);
    expect(state.revisionCount).toBe(MAX_REVISIONS);
    expect(state.factCheck?.problems).toEqual(["unsupported: x"]);
    expect(logged.at(-1)).toBe("style_editor#1");
  });

  it("keeps the checked draft when the style editor fails", async () => {
    agents.runFactChecker.mockResolvedValue(result(check(true)));
    agents.runStyleEditor.mockRejectedValue(new Error("markers changed"));

    const state = await buildGraph(ctx, settings).invoke({ prdText: "PRD" });

    expect(state.finalDraft).toEqual(draft(1));
  });
});
