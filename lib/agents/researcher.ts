import "server-only";
import { MODELS } from "@/lib/ai/models";
import {
  addUsage,
  callStructured,
  callWithWebSearch,
  prdBlock,
  textBlock,
  untrusted,
  type AgentResult,
} from "@/lib/ai/client";
import { RESEARCH_STRUCTURE_SYSTEM, RESEARCHER_SYSTEM } from "@/lib/ai/prompts";
import { ResearchFindingsSchema, type Research } from "@/lib/ai/schemas";
import { extractResearchNotes } from "./sources";

// Two steps, because citations can't be combined with structured output:
// 1. search the web and write notes (citations give us real URLs),
// 2. turn the notes into the Research shape.
export async function runResearcher(
  prdText: string,
): Promise<AgentResult<Research>> {
  const search = await callWithWebSearch({
    system: RESEARCHER_SYSTEM,
    content: [
      prdBlock(prdText),
      textBlock("Research the context for this PRD and write your notes."),
    ],
    model: MODELS.fast,
    // high: on medium it still cited many low-quality blogs in testing.
    effort: "high",
    // Search results are most of the cost (they are fed back to Claude).
    maxSearches: 3,
    maxFetches: 2,
  });

  const { notes, sources } = extractResearchNotes(search.data);
  const sourceList = sources
    .map((source) => `${source.id}: ${source.title} (${source.url})`)
    .join("\n");

  const structured = await callStructured({
    system: RESEARCH_STRUCTURE_SYSTEM,
    content: [
      prdBlock(prdText),
      textBlock(untrusted("research_notes", notes)),
      textBlock(untrusted("sources", sourceList || "(none)")),
      textBlock("Turn these notes into structured research."),
    ],
    schema: ResearchFindingsSchema,
    model: MODELS.fast,
    effort: "low",
  });

  // Drop any source id the model made up.
  const validIds = new Set(sources.map((source) => source.id));
  const keyFacts = structured.data.keyFacts.map((fact) => ({
    ...fact,
    sourceIds: fact.sourceIds.filter((id) => validIds.has(id)),
  }));

  return {
    data: { ...structured.data, keyFacts, sources },
    usage: addUsage(search.usage, structured.usage),
    model: search.model,
  };
}
