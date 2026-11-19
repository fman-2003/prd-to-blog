import { describe, expect, it } from "vitest";
import type { ClaimReview, Draft, Research } from "@/lib/ai/schemas";
import { judge } from "./fact-checker";

const research: Research = {
  productSummary: "",
  keyFacts: [],
  audienceAngle: "",
  sources: [{ id: "S1", url: "https://a.com", title: "A" }],
};
const draft = (markdown: string): Draft => ({
  title: "T",
  metaDescription: "M",
  markdown,
});
const claim = (
  verdict: "supported" | "unsupported" | "contradicted",
  sourceId: string | null = null,
) => ({
  claim: "X",
  verdict,
  evidence: "",
  sourceId,
});
const review = (claims: ClaimReview["claims"]): ClaimReview => ({
  claims,
  feedbackForWriter: "",
});

describe("judge", () => {
  it("passes when every claim is supported by a real source", () => {
    const result = judge(
      review([claim("supported", "S1"), claim("supported")]),
      research,
      draft("Fact [S1]."),
    );
    expect(result.passed).toBe(true);
    expect(result.problems).toEqual([]);
  });

  it("fails on unsupported or contradicted claims", () => {
    const result = judge(
      review([claim("unsupported"), claim("contradicted")]),
      research,
      draft(""),
    );
    expect(result.passed).toBe(false);
    expect(result.problems).toHaveLength(2);
  });

  it("fails when the model cites a source that doesn't exist", () => {
    const result = judge(
      review([claim("supported", "S9")]),
      research,
      draft(""),
    );
    expect(result.passed).toBe(false);
  });

  it("fails when the draft has a marker for an unknown source", () => {
    const result = judge(
      review([claim("supported")]),
      research,
      draft("Fact [S7]."),
    );
    expect(result.passed).toBe(false);
    expect(result.problems[0]).toContain("[S7]");
  });
});
