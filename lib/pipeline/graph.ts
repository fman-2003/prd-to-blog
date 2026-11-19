import "server-only";
import { END, START, StateGraph } from "@langchain/langgraph";
import { runFactChecker } from "@/lib/agents/fact-checker";
import { runResearcher } from "@/lib/agents/researcher";
import { runStyleEditor } from "@/lib/agents/style-editor";
import { runWriter } from "@/lib/agents/writer";
import type { Draft } from "@/lib/ai/schemas";
import {
  PipelineState,
  revisionFeedback,
  shouldRevise,
  type PipelineStateValue,
} from "./state";
import { withStepLogging, type PipelineContext } from "./step-logger";

// Reads a field a previous node must have set. Fails loudly if the graph is
// wired wrong, instead of passing undefined to an agent.
function need<T>(value: T | undefined, name: string): T {
  if (value === undefined) throw new Error(`Pipeline state is missing ${name}`);
  return value;
}

// START -> researcher -> writer -> fact_checker --(fail, revisions left)--> writer
//                                              \--(pass or out of tries)--> style_editor -> END
export function buildGraph(ctx: PipelineContext) {
  const researcher = async (state: PipelineStateValue) => {
    const { data } = await withStepLogging(ctx, "researcher", 1, {}, () =>
      runResearcher(state.prdText),
    );
    return { research: data };
  };

  const writer = async (state: PipelineStateValue) => {
    const research = need(state.research, "research");
    // A fact-check already exists only when we came back to fix a draft.
    const isRevision = state.factCheck !== undefined;
    const revisionCount = isRevision ? state.revisionCount + 1 : 0;

    const { data } = await withStepLogging(
      ctx,
      "writer",
      revisionCount + 1,
      { revision: isRevision, sources: research.sources.length },
      () =>
        runWriter({
          prdText: state.prdText,
          research,
          ...(isRevision && {
            previousDraft: state.draft,
            feedback: revisionFeedback(need(state.factCheck, "factCheck")),
          }),
        }),
    );
    return { draft: data, revisionCount };
  };

  const factChecker = async (state: PipelineStateValue) => {
    const { data } = await withStepLogging(
      ctx,
      "fact_checker",
      state.revisionCount + 1,
      {},
      () =>
        runFactChecker(
          state.prdText,
          need(state.research, "research"),
          need(state.draft, "draft"),
        ),
    );
    return { factCheck: data };
  };

  const styleEditor = async (state: PipelineStateValue) => {
    const draft = need(state.draft, "draft");
    try {
      const { data } = await withStepLogging(ctx, "style_editor", 1, {}, () =>
        runStyleEditor(draft),
      );
      const edited: Draft = {
        title: data.title,
        metaDescription: data.metaDescription,
        markdown: data.markdown,
      };
      return { finalDraft: edited };
    } catch {
      // Already logged as a failed step. Keep the fact-checked draft.
      return { finalDraft: draft };
    }
  };

  return new StateGraph(PipelineState)
    .addNode("researcher", researcher)
    .addNode("writer", writer)
    .addNode("fact_checker", factChecker)
    .addNode("style_editor", styleEditor)
    .addEdge(START, "researcher")
    .addEdge("researcher", "writer")
    .addEdge("writer", "fact_checker")
    .addConditionalEdges("fact_checker", shouldRevise, [
      "writer",
      "style_editor",
    ])
    .addEdge("style_editor", END)
    .compile();
}
