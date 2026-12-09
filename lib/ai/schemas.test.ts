import { describe, expect, it } from "vitest";
import { ClaimReviewSchema, DraftSchema, EditedSchema, ResearchSchema } from "./schemas";
import { draft, research } from "@/test/fixtures";

describe("agent schemas", () => {
  it("accept well-formed agent output", () => {
    expect(ResearchSchema.safeParse(research).success).toBe(true);
    expect(DraftSchema.safeParse(draft).success).toBe(true);
    expect(EditedSchema.safeParse({ ...draft, changes: ["Shorter intro"] }).success).toBe(true);
  });

  it("reject a verdict that is not on the list", () => {
    const review = {
      claims: [{ claim: "x", verdict: "probably", evidence: "", sourceId: null }],
      feedbackForWriter: "",
    };
    expect(ClaimReviewSchema.safeParse(review).success).toBe(false);
  });

  it("reject a draft with a missing field", () => {
    expect(DraftSchema.safeParse({ title: "T", markdown: "M" }).success).toBe(false);
  });
});
