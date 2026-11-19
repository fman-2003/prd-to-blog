import type Anthropic from "@anthropic-ai/sdk";
import { describe, expect, it } from "vitest";
import { extractResearchNotes, sameMarkers, sourceMarkers } from "./sources";

type Message = Anthropic.Beta.BetaMessage;

// Builds a fake message with only the fields extractResearchNotes reads.
const message = (content: unknown[]) => ({ content }) as unknown as Message;

const citation = (url: string, title: string) => ({
  type: "web_search_result_location",
  url,
  title,
  cited_text: "...",
  encrypted_index: "x",
});

describe("extractResearchNotes", () => {
  it("numbers cited sources and adds markers to the notes", () => {
    const { notes, sources } = extractResearchNotes([
      message([
        { type: "text", text: "Intro. " },
        {
          type: "text",
          text: "Fact A.",
          citations: [citation("https://a.com", "A")],
        },
        {
          type: "text",
          text: " Fact B.",
          citations: [
            citation("https://b.com", "B"),
            citation("https://a.com", "A"),
          ],
        },
      ]),
    ]);

    expect(sources).toEqual([
      { id: "S1", url: "https://a.com", title: "A" },
      { id: "S2", url: "https://b.com", title: "B" },
    ]);
    expect(notes).toBe("Intro. Fact A.[S1] Fact B.[S2][S1]");
  });

  it("falls back to search results when nothing is cited", () => {
    const { sources } = extractResearchNotes([
      message([
        {
          type: "web_search_tool_result",
          content: [
            { type: "web_search_result", url: "https://c.com", title: "C" },
          ],
        },
        { type: "text", text: "Notes without citations." },
      ]),
    ]);
    expect(sources).toEqual([{ id: "S1", url: "https://c.com", title: "C" }]);
  });

  it("ignores a search error result", () => {
    const { sources } = extractResearchNotes([
      message([
        {
          type: "web_search_tool_result",
          content: {
            type: "web_search_tool_result_error",
            error_code: "max_uses_exceeded",
          },
        },
      ]),
    ]);
    expect(sources).toEqual([]);
  });
});

describe("source markers", () => {
  it("lists each marker once, in order", () => {
    expect(sourceMarkers("A [S2]. B [S1][S2]. C [x]")).toEqual(["S2", "S1"]);
  });

  it("detects added or removed markers", () => {
    expect(sameMarkers("a [S1] b [S2]", "rewritten [S2] and [S1]")).toBe(true);
    expect(sameMarkers("a [S1] b [S1]", "a [S1] b")).toBe(false);
    expect(sameMarkers("a [S1]", "a [S1] [S3]")).toBe(false);
  });
});
