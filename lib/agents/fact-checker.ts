import "server-only";
import type { AgentSetting } from "@/lib/agent-settings";
import { MODELS } from "@/lib/ai/models";
import {
  callStructured,
  prdBlock,
  textBlock,
  untrusted,
  type AgentResult,
  type LiveSink,
} from "@/lib/ai/client";
import { FACT_CHECKER_SYSTEM } from "@/lib/ai/prompts";
import {
  ClaimReviewSchema,
  type ClaimReview,
  type Draft,
  type FactCheck,
  type Research,
} from "@/lib/ai/schemas";
import { sourceMarkers } from "./sources";

export async function runFactChecker(
  prdText: string,
  research: Research,
  draft: Draft,
  setting: AgentSetting,
  live?: LiveSink,
): Promise<AgentResult<FactCheck>> {
  const review = await callStructured({
    system: FACT_CHECKER_SYSTEM,
    content: [
      prdBlock(prdText),
      textBlock(untrusted("research", JSON.stringify(research, null, 2))),
      textBlock(untrusted("draft", JSON.stringify(draft, null, 2))),
      textBlock("Fact-check this draft."),
    ],
    schema: ClaimReviewSchema,
    model: MODELS[setting.model],
    effort: setting.effort,
    live,
  });

  return { ...review, data: judge(review.data, research, draft) };
}

// Code decides pass or fail. We don't just trust the model saying "passed".
export function judge(
  review: ClaimReview,
  research: Research,
  draft: Draft,
): FactCheck {
  const validIds = new Set(research.sources.map((source) => source.id));
  const problems: string[] = [];

  for (const claim of review.claims) {
    if (claim.verdict !== "supported")
      problems.push(`${claim.verdict}: ${claim.claim}`);
    if (claim.sourceId && !validIds.has(claim.sourceId)) {
      problems.push(`unknown source ${claim.sourceId}: ${claim.claim}`);
    }
  }
  for (const id of sourceMarkers(draft.markdown)) {
    if (!validIds.has(id))
      problems.push(`the draft cites [${id}], which is not in the research`);
  }

  return { ...review, passed: problems.length === 0, problems };
}
