import { describe, expect, it } from "vitest";
import type { FactCheck } from "@/lib/ai/schemas";
import { MAX_REVISIONS, revisionFeedback, shouldRevise } from "./state";

const factCheck = (passed: boolean): FactCheck => ({
  claims: [],
  feedbackForWriter: "Fix the pricing claim.",
  passed,
  problems: passed ? [] : ["unsupported: It costs $5."],
});

describe("shouldRevise", () => {
  it("goes to the style editor when the draft passes", () => {
    expect(shouldRevise({ factCheck: factCheck(true), revisionCount: 0 })).toBe(
      "style_editor",
    );
  });

  it("goes back to the writer when the draft fails and tries are left", () => {
    expect(shouldRevise({ factCheck: factCheck(false), revisionCount: 0 })).toBe(
      "writer",
    );
    expect(
      shouldRevise({
        factCheck: factCheck(false),
        revisionCount: MAX_REVISIONS - 1,
      }),
    ).toBe("writer");
  });

  it("stops revising after the last allowed revision", () => {
    expect(
      shouldRevise({ factCheck: factCheck(false), revisionCount: MAX_REVISIONS }),
    ).toBe("style_editor");
  });
});

describe("revisionFeedback", () => {
  it("includes the checker's notes and every problem", () => {
    const feedback = revisionFeedback(factCheck(false));
    expect(feedback).toContain("Fix the pricing claim.");
    expect(feedback).toContain("- unsupported: It costs $5.");
  });
});
