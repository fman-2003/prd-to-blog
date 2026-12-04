import { describe, expect, it } from "vitest";
import type { GraphStep } from "@/lib/runs";
import { buildAgentNodes, edgeInto, focusNode, reviseLoop } from "./agent-graph";

const step = (
  agent: GraphStep["agent"],
  attempt: number,
  status: GraphStep["status"],
): GraphStep => ({
  id: `${agent}-${attempt}`,
  agent,
  attempt,
  status,
  summary: [],
  live_text: "",
  duration_ms: 1,
  input_tokens: 0,
  output_tokens: 0,
  started_at: "",
});

describe("buildAgentNodes", () => {
  it("marks agents that haven't run as waiting while the run is live", () => {
    const nodes = buildAgentNodes([step("researcher", 1, "running")], "running");
    expect(nodes.map((node) => node.state)).toEqual([
      "running",
      "waiting",
      "waiting",
      "waiting",
    ]);
  });

  it("marks them skipped once the run has ended", () => {
    const nodes = buildAgentNodes([step("researcher", 1, "failed")], "failed");
    expect(nodes[1].state).toBe("skipped");
  });

  it("uses each agent's latest attempt", () => {
    const nodes = buildAgentNodes(
      [step("writer", 1, "completed"), step("writer", 2, "running")],
      "running",
    );
    expect(nodes[1].latest?.attempt).toBe(2);
    expect(nodes[1].attempts).toBe(2);
  });
});

describe("edgeInto and reviseLoop", () => {
  it("animates the link into a working agent", () => {
    const [, writer] = buildAgentNodes(
      [step("researcher", 1, "completed"), step("writer", 1, "running")],
      "running",
    );
    expect(edgeInto(writer)).toBe("active");
  });

  it("sends a revision through the loop, not the forward link", () => {
    const nodes = buildAgentNodes(
      [
        step("researcher", 1, "completed"),
        step("writer", 1, "completed"),
        step("fact_checker", 1, "completed"),
        step("writer", 2, "running"),
      ],
      "running",
    );
    expect(edgeInto(nodes[1])).toBe("done");
    expect(reviseLoop(nodes)).toEqual({ count: 1, active: true });
  });
});

describe("focusNode", () => {
  it("prefers the working agent, then the last one that ran", () => {
    const running = buildAgentNodes(
      [step("researcher", 1, "completed"), step("writer", 1, "running")],
      "running",
    );
    expect(focusNode(running).agent).toBe("writer");

    const done = buildAgentNodes(
      [step("researcher", 1, "completed"), step("writer", 1, "completed")],
      "failed",
    );
    expect(focusNode(done).agent).toBe("writer");
  });
});
