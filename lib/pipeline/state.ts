import { StateSchema } from "@langchain/langgraph";
import { z } from "zod";
import {
  DraftSchema,
  FactCheckSchema,
  ResearchSchema,
  type FactCheck,
} from "@/lib/ai/schemas";

// The shared state every node reads. A node returns only the fields it
// changes; a new value replaces the old one.
export const PipelineState = new StateSchema({
  prdText: z.string(),
  research: ResearchSchema.optional(),
  draft: DraftSchema.optional(),
  factCheck: FactCheckSchema.optional(),
  revisionCount: z.number().default(0),
  finalDraft: DraftSchema.optional(),
});

export type PipelineStateValue = typeof PipelineState.State;

export const MAX_REVISIONS = 2;

// Router after the fact-checker: back to the writer while the draft fails and
// revisions are left, otherwise on to the style editor. If it still fails
// after the last revision, the problems are shown as unresolved claims.
export function shouldRevise(state: {
  factCheck?: FactCheck;
  revisionCount: number;
}): "writer" | "style_editor" {
  const failed = state.factCheck !== undefined && !state.factCheck.passed;
  return failed && state.revisionCount < MAX_REVISIONS
    ? "writer"
    : "style_editor";
}

// What the writer is told to fix: the checker's notes plus the problems code
// found (code checks, like unknown source ids, the model never saw).
export function revisionFeedback(factCheck: FactCheck): string {
  return [
    factCheck.feedbackForWriter,
    "Problems to fix:",
    ...factCheck.problems.map((problem) => `- ${problem}`),
  ].join("\n");
}
