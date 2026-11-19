---
name: add-agent
description: Add a new AI agent (a pipeline stage like researcher, fact-checker or style editor) to the PRD-to-blog pipeline. Use when the user wants a new agent, a new pipeline step, or to change what an agent returns.
---

# Add an agent

Reference agents: `lib/agents/writer.ts` (simple), `lib/agents/fact-checker.ts` (code decides pass/fail), `lib/agents/researcher.ts` (web search).

1. **Schema** in `lib/ai/schemas.ts`: a Zod object for the exact JSON the model returns, plus `export type X = z.infer<typeof XSchema>`. Use `.describe()` for hints. Prefer descriptions over strict limits such as `.max()`, because a failed limit fails the whole step. Anything code decides (pass/fail, source URLs) is NOT in the model's schema; add it to the type afterwards.

2. **System prompt** in `lib/ai/prompts.ts`: `export const X_SYSTEM`. Keep it fixed (no dates or ids) so caching works, and end it with `${UNTRUSTED_DATA_RULE}`. Add any new tag name you use to that rule.

3. **Agent file** `lib/agents/<name>.ts`:
   - Start with `import "server-only";`.
   - Build `content` with `prdBlock(prdText)` first when the agent needs the PRD (the cached part), then `textBlock(untrusted("<tag>", ...))` for every piece of untrusted data, then one plain instruction.
   - Call `callStructured({ model, system, content, schema, effort })`, or `callWithWebSearch(...)` for web research, from `lib/ai/client.ts`. Never create another Anthropic client.
   - Model: `MODELS.fast` (Sonnet 5.5) by default; `MODELS.strong` (Opus 5.5) only for accuracy gates like the fact-checker. Changing a model is the user's decision. Prices are in `lib/ai/models.ts`; add any new model there.
   - Effort (current choices): researcher search `high`, structuring `low`, writer `high`, style editor `low`, fact-checker (Opus) `high`.
   - Return `AgentResult<T>` (`{ data, usage, model }`).

4. **Decide in code, not with the model:** pass/fail rules and safety checks go in a plain exported function after the call (like `judge()` in the fact-checker). If code rejects an answer, throw `RejectedOutputError(message, usage, model)` so the spent tokens are still logged.

5. **Web sources:** take URLs only from API blocks (citations, `web_search_tool_result`), never from the model's text. Helpers are in `lib/agents/sources.ts`.

6. **Tests (free):** put Vitest tests next to the file (`<name>.test.ts`) for the code rules. Run `npm test`.

7. **Wire it into the pipeline:** add the agent name to `AgentName` and `AGENT_LABELS` in `lib/runs.ts`, a summary for its output in `components/step-output.tsx`, and to the `agent_name` enum with a new migration (`alter type public.agent_name add value '<name>';`, see the `add-supabase-table` skill). Add any new state field to `PipelineState` in `lib/pipeline/state.ts` (Zod, `.optional()` if a later node sets it). In `lib/pipeline/graph.ts`, add a node function that calls the agent wrapped in `withStepLogging(ctx, "<name>", attempt, input, () => runX(...))` and returns only the fields it changes, then `.addNode()` and its edges. Keep `input` small (counts, flags), because the PRD is already stored on the run. Add the node to the fake-agent tests in `lib/pipeline/graph.test.ts`.

8. **Try it** with the `run-agent-script` skill.
