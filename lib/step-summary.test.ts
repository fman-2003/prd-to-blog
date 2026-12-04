import { describe, expect, it } from "vitest";
import type { RunStep } from "./runs";
import { toGraphSteps } from "./step-summary";

const step = (
  agent: RunStep["agent"],
  attempt: number,
  output: unknown,
): RunStep => ({
  id: `${agent}-${attempt}`,
  agent,
  attempt,
  status: "completed",
  output,
  live_text: `text of ${agent} ${attempt}`,
  duration_ms: 1,
  input_tokens: 0,
  output_tokens: 0,
  started_at: "",
});

describe("toGraphSteps", () => {
  const steps = [
    step("researcher", 1, { sources: [{}, {}], keyFacts: [{}] }),
    step("writer", 1, { title: "First", markdown: "one two" }),
    step("writer", 2, { title: "Second", markdown: "one two three" }),
  ];
  const graph = toGraphSteps(steps);

  it("sends summary lines instead of the output", () => {
    expect(graph[0]).not.toHaveProperty("output");
    expect(graph[0].summary).toEqual(["2 sources found", "1 key facts noted"]);
    expect(graph[2].summary).toEqual(["Draft: Second", "3 words"]);
  });

  it("keeps live text only for each agent's latest attempt", () => {
    expect(graph.map((s) => s.live_text)).toEqual([
      "text of researcher 1",
      "",
      "text of writer 2",
    ]);
  });
});
