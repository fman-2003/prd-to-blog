import "server-only";
import { MODELS } from "@/lib/ai/models";
import {
  callStructured,
  prdBlock,
  textBlock,
  untrusted,
  type ContentBlock,
} from "@/lib/ai/client";
import { WRITER_SYSTEM } from "@/lib/ai/prompts";
import { DraftSchema, type Draft, type Research } from "@/lib/ai/schemas";

export type WriterInput = {
  prdText: string;
  research?: Research;
  // Set on a revision: the draft that failed the fact check and why.
  previousDraft?: Draft;
  feedback?: string;
};

export async function runWriter(input: WriterInput) {
  // The PRD goes first so the cached prefix is the same on every retry.
  const content: ContentBlock[] = [prdBlock(input.prdText)];

  if (input.research) {
    content.push(
      textBlock(untrusted("research", JSON.stringify(input.research, null, 2))),
    );
  }
  if (input.previousDraft) {
    content.push(
      textBlock(
        untrusted(
          "previous_draft",
          JSON.stringify(input.previousDraft, null, 2),
        ),
      ),
    );
    content.push(textBlock(untrusted("feedback", input.feedback ?? "")));
    content.push(
      textBlock(
        "Revise the previous draft to fix every problem in the feedback.",
      ),
    );
  } else {
    content.push(textBlock("Write the blog post for this PRD."));
  }

  return callStructured({
    system: WRITER_SYSTEM,
    content,
    schema: DraftSchema,
    model: MODELS.fast,
    // high: on medium the first draft needed 2 revisions in testing; each
    // revision costs another Opus fact-check, so fewer revisions is cheaper.
    effort: "high",
  });
}
