import {
  AGENT_ORDER,
  isActive,
  type AgentName,
  type RunStatus,
  type GraphStep,
  type StepStatus,
} from "./runs";

// Shared by the browser and the server: no server-only imports here.

export type NodeState = StepStatus | "waiting" | "skipped";
export type EdgeState = "pending" | "active" | "done";

export type AgentNode = {
  agent: AgentName;
  state: NodeState;
  latest: GraphStep | null; // the agent's last attempt
  attempts: number;
};

// One node per agent, in pipeline order. Steps arrive sorted by start time,
// so an agent's last step is its latest attempt.
export function buildAgentNodes(
  steps: GraphStep[],
  runStatus: RunStatus,
): AgentNode[] {
  return AGENT_ORDER.map((agent) => {
    const own = steps.filter((step) => step.agent === agent);
    const latest = own.at(-1) ?? null;
    const state: NodeState = latest
      ? latest.status
      : isActive(runStatus)
        ? "waiting"
        : "skipped";
    return { agent, state, latest, attempts: own.length };
  });
}

// The link into a node from the agent before it. A writer revision comes
// back from the fact-checker (the revise loop), not along this link.
export function edgeInto(node: AgentNode): EdgeState {
  if (node.state === "running") {
    return node.agent === "writer" && node.attempts > 1 ? "done" : "active";
  }
  return node.latest ? "done" : "pending";
}

// How often the fact-checker sent the draft back, and whether a revision is
// being written right now.
export function reviseLoop(nodes: AgentNode[]): {
  count: number;
  active: boolean;
} {
  const writer = nodes.find((node) => node.agent === "writer");
  if (!writer) return { count: 0, active: false };
  return {
    count: Math.max(0, writer.attempts - 1),
    active: writer.state === "running" && writer.attempts > 1,
  };
}

// The node to show in the console: the working agent, else the last one
// that ran, else the first.
export function focusNode(nodes: AgentNode[]): AgentNode {
  return (
    nodes.find((node) => node.state === "running") ??
    nodes.findLast((node) => node.latest !== null) ??
    nodes[0]
  );
}
