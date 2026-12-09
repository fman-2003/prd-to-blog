// Sample data shared by unit and component tests.
import type { Draft, FactCheck, Research } from "@/lib/ai/schemas";
import type { FinalArticle, GraphStep, RunStep } from "@/lib/runs";

export const research: Research = {
  productSummary: "Offline mode lets the app work without a connection.",
  keyFacts: [{ fact: "Most users open the app on the train.", sourceIds: ["S1"] }],
  audienceAngle: "Commuters",
  sources: [
    { id: "S1", url: "https://example.com/a", title: "Source A" },
    { id: "S2", url: "https://example.com/b", title: "Source B" },
  ],
};

export const draft: Draft = {
  title: "Work offline",
  metaDescription: "The app now works without a connection.",
  markdown: "Offline mode is here [S1]. It syncs later [S2].",
};

export const passedCheck: FactCheck = {
  claims: [
    { claim: "Works offline", verdict: "supported", evidence: "PRD says so", sourceId: null },
    { claim: "Used on trains", verdict: "supported", evidence: "Survey", sourceId: "S1" },
  ],
  feedbackForWriter: "",
  passed: true,
  problems: [],
};

export const failedCheck: FactCheck = {
  claims: [
    { claim: "Works offline", verdict: "supported", evidence: "PRD", sourceId: null },
    { claim: "Saves 3 hours a day", verdict: "unsupported", evidence: "Not found", sourceId: null },
    { claim: "Launched in 2019", verdict: "contradicted", evidence: "PRD says 2026", sourceId: "S9" },
  ],
  feedbackForWriter: "Remove the made-up numbers.",
  passed: false,
  problems: ["unsupported: Saves 3 hours a day"],
};

export const article: FinalArticle = {
  ...draft,
  sources: research.sources,
  unresolvedClaims: [],
};

let nextId = 0;

// A run step with sensible defaults; pass only what a test cares about.
export function step(fields: Partial<RunStep> = {}): RunStep {
  nextId++;
  return {
    id: `step-${nextId}`,
    agent: "researcher",
    attempt: 1,
    status: "completed",
    output: {},
    live_text: "",
    duration_ms: 1000,
    input_tokens: 100,
    output_tokens: 50,
    started_at: new Date(Date.UTC(2026, 0, 1, 0, 0, nextId)).toISOString(),
    ...fields,
  };
}

// A step as the agent graph gets it: no output, a summary instead.
export function graphStep(fields: Partial<GraphStep> = {}): GraphStep {
  const full: Partial<RunStep> = step(fields);
  delete full.output;
  return { summary: [], ...(full as Omit<RunStep, "output">), ...fields };
}

export const usage = { inputTokens: 10, outputTokens: 5, cacheReadTokens: 0, cacheWriteTokens: 0 };
