import { beforeEach, describe, expect, it, vi } from "vitest";
import { RejectedOutputError } from "@/lib/ai/client";
import { MODELS } from "@/lib/ai/models";
import { draft, failedCheck, research, usage } from "@/test/fixtures";
import { runResearcher } from "./researcher";
import { runStyleEditor } from "./style-editor";
import { runWriter } from "./writer";

// The agents with a fake Claude: only the two call helpers are replaced, so
// the prompt helpers and error class stay real.
const claude = vi.hoisted(() => ({
  callStructured: vi.fn(),
  callWithWebSearch: vi.fn(),
}));
vi.mock("@/lib/ai/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/ai/client")>()),
  ...claude,
}));

const setting = { model: "opus", effort: "high" } as const;

// All the text Claude was sent in one call.
const sentText = (call: number) =>
  (claude.callStructured.mock.calls[call][0].content as { text: string }[])
    .map((block) => block.text)
    .join("\n");

beforeEach(() => vi.clearAllMocks());

describe("runResearcher", () => {
  beforeEach(() => {
    claude.callWithWebSearch.mockResolvedValue({
      model: MODELS.opus,
      usage,
      data: [
        {
          content: [
            {
              type: "text",
              text: "Commuters want offline mode.",
              citations: [
                { type: "web_search_result_location", url: "https://example.com/a", title: "Source A" },
              ],
            },
          ],
        },
      ],
    });
    claude.callStructured.mockResolvedValue({
      model: MODELS.opus,
      usage,
      data: {
        productSummary: "Offline mode",
        audienceAngle: "Commuters",
        keyFacts: [{ fact: "Commuters want it", sourceIds: ["S1", "S7"] }],
      },
    });
  });

  it("uses the user's model and effort for the web search", async () => {
    await runResearcher("PRD", setting);
    const params = claude.callWithWebSearch.mock.calls[0][0];
    expect(params.model).toBe(MODELS.opus);
    expect(params.effort).toBe("high");
  });

  it("takes sources from the search citations and drops made-up ids", async () => {
    const result = await runResearcher("PRD", setting);

    expect(result.data.sources).toEqual([{ id: "S1", url: "https://example.com/a", title: "Source A" }]);
    expect(result.data.keyFacts[0].sourceIds).toEqual(["S1"]);
  });

  it("adds up the tokens of both calls", async () => {
    const result = await runResearcher("PRD", setting);
    expect(result.usage.inputTokens).toBe(usage.inputTokens * 2);
  });

  it("sends the notes as untrusted data", async () => {
    await runResearcher("PRD", setting);
    expect(sentText(0)).toContain("<research_notes>\nCommuters want offline mode.[S1]\n</research_notes>");
  });
});

describe("runWriter", () => {
  beforeEach(() => claude.callStructured.mockResolvedValue({ data: draft, usage, model: MODELS.opus }));

  it("asks for a first draft from the PRD and research", async () => {
    await runWriter({ prdText: "My PRD", research }, setting);

    const text = sentText(0);
    expect(text).toContain("<prd>\nMy PRD\n</prd>");
    expect(text).toContain("<research>");
    expect(text).toContain("Write the blog post");
    expect(text).not.toContain("previous_draft");
  });

  it("asks for a revision with the previous draft and the feedback", async () => {
    await runWriter({ prdText: "My PRD", research, previousDraft: draft, feedback: "Fix the numbers" }, setting);

    const text = sentText(0);
    expect(text).toContain("<previous_draft>");
    expect(text).toContain("<feedback>\nFix the numbers\n</feedback>");
    expect(text).toContain("Revise the previous draft");
  });

  it("puts the PRD first, so the cached prefix stays the same", async () => {
    await runWriter({ prdText: "My PRD", research, previousDraft: draft, feedback: "x" }, setting);
    const first = claude.callStructured.mock.calls[0][0].content[0];
    expect(first.cache_control).toEqual({ type: "ephemeral" });
  });
});

describe("runStyleEditor", () => {
  it("returns the edit when the source markers are unchanged", async () => {
    const edited = { ...draft, markdown: "Offline is here [S1]. Syncs later [S2].", changes: ["Shorter"] };
    claude.callStructured.mockResolvedValue({ data: edited, usage, model: MODELS.sonnet });

    await expect(runStyleEditor(draft)).resolves.toMatchObject({ data: edited });
  });

  it("rejects an edit that drops a source marker, keeping the token count", async () => {
    const edited = { ...draft, markdown: "Offline is here [S1].", changes: [] };
    claude.callStructured.mockResolvedValue({ data: edited, usage, model: MODELS.sonnet });

    const error = await runStyleEditor(draft).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(RejectedOutputError);
    expect((error as RejectedOutputError).usage).toEqual(usage);
  });

  it("always runs on the fixed cheap setting", async () => {
    claude.callStructured.mockResolvedValue({ data: { ...draft, changes: [] }, usage, model: MODELS.sonnet });
    await runStyleEditor(draft);
    const params = claude.callStructured.mock.calls[0][0];
    expect(params.model).toBe(MODELS.sonnet);
    expect(params.effort).toBe("low");
  });
});

describe("runFactChecker", () => {
  it("lets code, not the model, decide pass or fail", async () => {
    const { runFactChecker } = await import("./fact-checker");
    // What the model returns: claims and feedback, no verdict.
    const review = { claims: failedCheck.claims, feedbackForWriter: failedCheck.feedbackForWriter };
    claude.callStructured.mockResolvedValue({ data: review, usage, model: MODELS.opus });

    const result = await runFactChecker("PRD", research, draft, setting);

    expect(result.data.passed).toBe(false);
    expect(result.data.problems).toContain("unknown source S9: Launched in 2019");
  });
});
