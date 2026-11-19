import type Anthropic from "@anthropic-ai/sdk";
import type { Source } from "@/lib/ai/schemas";

type Message = Anthropic.Beta.BetaMessage;

const MAX_UNCITED_SOURCES = 10;

// Builds research notes and a source list from the web-search messages.
// URLs come only from the API's citation and search-result blocks, never from
// the model's own text, so a made-up link can't get into the list.
export function extractResearchNotes(messages: Message[]): {
  notes: string;
  sources: Source[];
} {
  const sources = new Map<string, Source>(); // keyed by URL

  const idFor = (url: string, title: string | null) => {
    let source = sources.get(url);
    if (!source) {
      source = { id: `S${sources.size + 1}`, url, title: title || url };
      sources.set(url, source);
    }
    return source.id;
  };

  // Notes text, with [S#] added after each passage that cites a source.
  const parts: string[] = [];
  for (const message of messages) {
    for (const block of message.content) {
      if (block.type !== "text") continue;
      const ids = new Set<string>();
      for (const citation of block.citations ?? []) {
        if (citation.type === "web_search_result_location")
          ids.add(idFor(citation.url, citation.title));
      }
      parts.push(block.text + [...ids].map((id) => `[${id}]`).join(""));
    }
  }

  // No citations at all: fall back to the first search results.
  if (sources.size === 0) {
    for (const message of messages) {
      for (const block of message.content) {
        if (
          block.type !== "web_search_tool_result" ||
          !Array.isArray(block.content)
        )
          continue;
        for (const result of block.content) {
          if (sources.size < MAX_UNCITED_SOURCES)
            idFor(result.url, result.title);
        }
      }
    }
  }

  return { notes: parts.join("").trim(), sources: [...sources.values()] };
}

// All source ids used as [S#] markers in a text, in order of first use.
export function sourceMarkers(text: string): string[] {
  return [
    ...new Set([...text.matchAll(/\[(S\d+)\]/g)].map((match) => match[1])),
  ];
}

// Every [S#] marker, counted, so we can tell if an editor added or dropped any.
export function markerCounts(text: string): Map<string, number> {
  const counts = new Map<string, number>();
  for (const match of text.matchAll(/\[(S\d+)\]/g))
    counts.set(match[1], (counts.get(match[1]) ?? 0) + 1);
  return counts;
}

export function sameMarkers(a: string, b: string): boolean {
  const countsA = markerCounts(a);
  const countsB = markerCounts(b);
  if (countsA.size !== countsB.size) return false;
  for (const [id, count] of countsA)
    if (countsB.get(id) !== count) return false;
  return true;
}
