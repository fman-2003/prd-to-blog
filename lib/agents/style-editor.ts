import "server-only";
import { STYLE_EDITOR_SETTING } from "@/lib/agent-settings";
import { MODELS } from "@/lib/ai/models";
import {
  callStructured,
  RejectedOutputError,
  textBlock,
  untrusted,
  type AgentResult,
  type LiveSink,
} from "@/lib/ai/client";
import { STYLE_EDITOR_SYSTEM } from "@/lib/ai/prompts";
import { EditedSchema, type Draft, type Edited } from "@/lib/ai/schemas";
import { sameMarkers } from "./sources";

export async function runStyleEditor(
  draft: Draft,
  live?: LiveSink,
): Promise<AgentResult<Edited>> {
  const result = await callStructured({
    system: STYLE_EDITOR_SYSTEM,
    content: [
      textBlock(untrusted("draft", JSON.stringify(draft, null, 2))),
      textBlock("Edit this post."),
    ],
    schema: EditedSchema,
    model: MODELS[STYLE_EDITOR_SETTING.model],
    effort: STYLE_EDITOR_SETTING.effort,
    live,
  });

  // Guard: the editor must not add or drop source markers. If it did, the
  // caller keeps the fact-checked draft instead.
  if (!sameMarkers(draft.markdown, result.data.markdown)) {
    throw new RejectedOutputError(
      "The style editor changed the source markers, so its edit was rejected",
      result.usage,
      result.model,
    );
  }
  return result;
}
