import type { Draft, Edited, FactCheck, Research } from "@/lib/ai/schemas";
import type { GraphStep, RunStep } from "./runs";

// Shared by the browser and the server: no server-only imports here.

// Only what the agent graph shows, because everything passed to a client
// component is sent to the browser, and again on every live refresh:
// - no output (long drafts and research), only its summary lines,
// - live text only for each agent's latest attempt (older ones are never
//   shown in the graph; the Activity section shows their output).
export function toGraphSteps(steps: RunStep[]): GraphStep[] {
  // Steps are in start order, so the last id stored per agent is its latest.
  const latest = new Map(steps.map((step) => [step.agent, step.id]));
  return steps.map((step) => ({
    id: step.id,
    agent: step.agent,
    attempt: step.attempt,
    status: step.status,
    live_text: latest.get(step.agent) === step.id ? step.live_text : "",
    duration_ms: step.duration_ms,
    input_tokens: step.input_tokens,
    output_tokens: step.output_tokens,
    started_at: step.started_at,
    summary: summarizeStep(step),
  }));
}

export function wordCount(text = ""): number {
  return text.split(/\s+/).filter(Boolean).length;
}

// A few short lines on what a step produced, for the agent graph.
// Outputs are written by our own pipeline, but read defensively anyway.
export function summarizeStep(step: RunStep): string[] {
  const output = (step.output ?? {}) as Record<string, unknown>;

  if (step.status === "failed") {
    return [String(output.error ?? "This step failed.")];
  }
  if (step.status === "running") return [];

  switch (step.agent) {
    case "researcher": {
      const research = output as Partial<Research>;
      return [
        `${research.sources?.length ?? 0} sources found`,
        `${research.keyFacts?.length ?? 0} key facts noted`,
      ];
    }
    case "writer": {
      const draft = output as Partial<Draft>;
      return [
        `Draft: ${draft.title ?? "untitled"}`,
        `${wordCount(draft.markdown)} words`,
      ];
    }
    case "fact_checker": {
      const check = output as Partial<FactCheck>;
      const claims = check.claims ?? [];
      const flagged = claims.filter(
        (claim) => claim.verdict !== "supported",
      ).length;
      return [
        `${check.passed ? "Passed" : "Not passed"} · ${claims.length} claims`,
        flagged > 0 ? `${flagged} flagged` : "None flagged",
      ];
    }
    case "style_editor": {
      const edited = output as Partial<Edited>;
      const changes = edited.changes ?? [];
      return [`${changes.length} edits made`, ...changes.slice(0, 2)];
    }
  }
}
