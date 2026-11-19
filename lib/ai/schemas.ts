import { z } from "zod";

// Each schema is the exact JSON shape an agent must return.
// The SDK turns it into a JSON schema for Claude and validates the reply.

export const SourceSchema = z.object({
  id: z.string().describe('Short id used in the draft, like "S1"'),
  url: z.string(),
  title: z.string(),
});

// What the model returns. Sources are added in code from the search results.
export const ResearchFindingsSchema = z.object({
  productSummary: z.string(),
  keyFacts: z.array(
    z.object({
      fact: z.string(),
      sourceIds: z.array(z.string()),
    }),
  ),
  audienceAngle: z.string(),
});

export const ResearchSchema = ResearchFindingsSchema.extend({
  sources: z.array(SourceSchema),
});

export const DraftSchema = z.object({
  title: z.string(),
  metaDescription: z.string().describe("At most 160 characters"),
  markdown: z.string().describe("The full blog post body in Markdown"),
});

export const VerdictSchema = z.enum(["supported", "unsupported", "contradicted"]);

// What the model returns. Pass/fail is decided in code, not by the model.
export const ClaimReviewSchema = z.object({
  claims: z.array(
    z.object({
      claim: z.string(),
      verdict: VerdictSchema,
      evidence: z.string(),
      sourceId: z.string().nullable(),
    }),
  ),
  feedbackForWriter: z.string(),
});

// The model's review plus the verdict code adds (see judge() in the fact-checker).
export const FactCheckSchema = ClaimReviewSchema.extend({
  passed: z.boolean(),
  problems: z.array(z.string()),
});

export const EditedSchema = DraftSchema.extend({
  changes: z.array(z.string()),
});

export type Source = z.infer<typeof SourceSchema>;
export type Research = z.infer<typeof ResearchSchema>;
export type Draft = z.infer<typeof DraftSchema>;
export type ClaimReview = z.infer<typeof ClaimReviewSchema>;
export type FactCheck = z.infer<typeof FactCheckSchema>;
export type Edited = z.infer<typeof EditedSchema>;
