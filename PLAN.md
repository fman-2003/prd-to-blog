# Plan: Multi-Agent Data Ops for Content Teams (PRD → Blog Post)

## Context

Content teams spend a lot of time turning product requirement documents (PRDs) into blog posts: researching, drafting, checking facts, then editing. This app automates that with four AI agents in a pipeline. The user pastes or uploads a PRD, the agents run one after another, and the user sees the final article plus the output of every stage.

Starting point: [my-app/](./) is a fresh Next.js 16.4 + React 19.3 + Tailwind 4 + TypeScript scaffold. There is no AI, database, or auth code yet. [my-app/AGENTS.md](./AGENTS.md) says Next 16 differs from older versions, so read `my-app/node_modules/next/dist/docs/01-app/` before writing each Next feature (Server Actions, `after()`, `proxy.ts` (it used to be called middleware), route handl  ers).

Decisions made:
- **AI:** Claude through the official `@anthropic-ai/sdk`. The fact-checker uses `claude-opus-5-5`; the other agents use `claude-sonnet-5-5` (switched in Phase 7 to halve cost). Models and prices live in `lib/ai/models.ts`.
- **Research:** live web search using Claude's built-in `web_search` and `web_fetch` tools.
- **Data:** Supabase (Postgres, Auth, Row Level Security, Realtime).
- **Flow:** runs on its own from start to finish. If the fact-checker finds problems, the draft goes back to the writer, at most 2 times.
- **Orchestration:** LangGraph JS (`@langchain/langgraph`). Each graph step calls the Anthropic SDK directly. We skip LangChain's model wrappers, so there is one less layer to learn and debug.

---

## Architecture

```
Browser ── Server Action: createRun ──► insert `runs` row (status=queued)
   ▲                                   └─ after(): startPipeline(runId)  (runs after the response is sent)
   │                                          │
   │                                LangGraph StateGraph
   │                  researcher → writer → factChecker ─┬─(fail & revisions<2)─► writer
   │                                                     └─(pass or max)──────► styleEditor → END
   │                                          │
   │                  every step writes a `run_steps` row (input, output, tokens, time)
   │                                          │
   └──── Supabase Realtime (live updates over a websocket) ◄── runs / run_steps changes
```

Why a background job plus Realtime instead of keeping one long HTTP request open: a run takes minutes because of web search and four model calls. If the user closes the tab, the run keeps going, the history is saved in the database as it happens, and the page updates live with no polling.

### New tech, explained briefly (AGENTS.md rule 8)
- **LangGraph StateGraph**: you define a shared state object, "nodes" (functions that read the state and return updates), and "edges" (which node runs next). A *conditional edge* is a function that picks the next node, and that gives us the writer↔fact-checker loop.
- **Structured outputs + Zod**: `client.messages.parse({ output_config: { format: zodOutputFormat(Schema) } })` makes Claude return JSON that matches a Zod schema. You get typed data back instead of free text you have to parse.
- **Server tools (`web_search_20260209`, `web_fetch_20260209`)**: tools that run on Anthropic's servers. You list them in `tools`, and the search results come back inside the same response. You don't need a separate search API key.
- **`after()`** (from `next/server`): runs code after the response has gone to the browser. Good for starting background work.
- **RLS (Row Level Security)**: Postgres rules such as `user_id = auth.uid()`. The database itself stops users from reading other users' rows.
- **Supabase Realtime**: pushes database row changes to the browser over a websocket. It follows RLS.

---

## Folder structure (inside `my-app/`)

```
app/
  page.tsx                  dashboard: new-run form + recent runs (Server Component)
  login/page.tsx            magic-link sign in
  auth/callback/route.ts    Supabase auth code exchange
  runs/[id]/page.tsx        final article + stage timeline
  actions/runs.ts           Server Action: createRun (validate, rate-limit, insert, after())
components/
  prd-form.tsx  run-timeline.tsx  step-card.tsx  article-view.tsx  claims-table.tsx
lib/
  supabase/server.ts        cookie-based client for Server Components/Actions (@supabase/ssr)
  supabase/browser.ts       browser client (Realtime subscriptions)
  supabase/admin.ts         secret-key client, `import "server-only"`, pipeline writes only
  ai/client.ts              one Anthropic client + `callStructured()` helper (DRY)
  ai/schemas.ts             all Zod schemas (Research, Draft, FactCheck, Edited)
  ai/prompts.ts             system prompts per agent
  agents/researcher.ts  agents/writer.ts  agents/fact-checker.ts  agents/style-editor.ts
  pipeline/state.ts         LangGraph state definition (Annotation)
  pipeline/graph.ts         nodes + edges + `shouldRevise()` router
  pipeline/step-logger.ts   `withStepLogging(agent, fn)` wraps every node
  pipeline/start.ts         startPipeline(runId): load run → invoke graph → save result
supabase/migrations/0001_init.sql
proxy.ts                    refresh the Supabase session, protect routes
```

---

## Data model (`supabase/migrations/0001_init.sql`)

There are only two tables. Sources and claims are stored as JSONB inside the step outputs, and Zod validates their shape.

**`runs`**: `id uuid pk`, `user_id uuid → auth.users`, `prd_title text`, `prd_text text` (max ~50k chars), `status` enum (`queued|running|completed|failed`), `current_stage text`, `revision_count int`, `final_article jsonb` (`{title, markdown, metaDescription}`), `error text`, `total_input_tokens int`, `total_output_tokens int`, `created_at`, `updated_at`.

**`run_steps`**: `id uuid pk`, `run_id → runs on delete cascade`, `user_id`, `agent` enum (`researcher|writer|fact_checker|style_editor`), `attempt int`, `status` (`running|completed|failed`), `input jsonb`, `output jsonb`, `model text`, `input_tokens`, `output_tokens`, `duration_ms`, `started_at`, `finished_at`.

- Indexes: `runs(user_id, created_at desc)`, `run_steps(run_id, started_at)`.
- RLS: users can `select` and `insert` only their own `runs` rows (`user_id = auth.uid()`). They can only `select` their own `run_steps` rows. Users get no `update` or `delete` policy. Only the pipeline (service role, server-only) updates rows.
- Turn on Realtime for both tables.

---

## The agents

All four share one helper, `callStructured({ system, content, schema, effort, tools? })` in `lib/ai/client.ts`. It handles:
- the model constant, an explicit `output_config.effort` (the default on Opus 5.5 is `medium`), and `max_tokens: 16000`;
- the `stop_reason` check, so refusals and `max_tokens` cutoffs become clear errors;
- **refusal fallbacks**: `fallbacks: "default"` with beta `server-side-fallback-2026-07-01`. If Claude declines a request, the API retries it on another model in the same call. I will turn this on by default, and it's easy to remove;
- returning `{ data, usage }` so the step logger can record token counts.

| Agent | Input | Tools | Output schema | Effort |
|---|---|---|---|---|
| **Researcher** | PRD | `web_search` (max_uses ~5), `web_fetch` | `Research { productSummary, keyFacts[{fact, sourceIds[]}], audienceAngle, sources[{id, url, title}] }` | high |
| **Writer** | PRD + Research (+ previous draft and fact-check feedback when revising) | none | `Draft { title, metaDescription, markdown }` with `[S1]`-style source markers | medium |
| **Fact-checker** | Draft + PRD + Research | none (v1) | `FactCheck { claims[{claim, verdict: supported\|unsupported\|contradicted, evidence, sourceId?}], passed, feedbackForWriter }` | high |
| **Style editor** | Checked draft | none | `Edited { title, metaDescription, markdown, changes[] }` | medium |

Notes per agent:
- **Researcher runs in two steps.** (1) A web-search call that writes research notes. We use the SDK tool runner (`client.beta.messages.toolRunner(...).runUntilDone()`), which handles `pause_turn` (when a long search turn stops and has to be resumed). **Source URLs are taken in code from the `web_search_tool_result` blocks**, not from the model's text, so a made-up URL can't get into the list. (2) A `messages.parse` call turns the notes into the `Research` schema. We need two steps because citations can't be combined with structured output.
- **Fact-checker**: Claude gives each claim a verdict. Then **code** decides pass or fail: `passed = no claim is unsupported or contradicted AND every sourceId exists in research.sources`. That way we don't just trust the model saying "passed".
- **Style editor** is told: "Do not add, remove, or change facts or source markers." A code guard checks that the set of `[S#]` markers did not change. If it did, the step fails and the fact-checked draft is used as is.
- **Prompt injection safety**: the PRD and web pages are untrusted. Each system prompt says to treat them as data, not instructions. No agent has tools that can take actions, and every output is checked against a schema.
- **Caching**: keep system prompts fixed (no timestamps), and put `cache_control` on the PRD block. Writer and fact-checker retries then reuse the cached prefix, which is cheaper and faster.

---

## Pipeline (LangGraph)

`lib/pipeline/state.ts` holds the state: `runId, prdText, research, draft, factCheck, revisionCount, finalArticle`.

`lib/pipeline/graph.ts`:
```
START → researcher → writer → factChecker
factChecker --shouldRevise()--> writer        (if !passed && revisionCount < 2)
                             └-> styleEditor  (otherwise; if still failing, unresolved claims are flagged in the UI)
styleEditor → END
```
- `withStepLogging(agent, nodeFn)` wraps each node. It inserts a `run_steps` row with status `running`, runs the node, then saves output, tokens, and duration (or the error), and updates `runs.current_stage`. This one wrapper gives us the full stage history with no repeated code.
- `startPipeline(runId)` marks the run `running`, calls `graph.invoke()`, then saves `final_article` and marks it `completed`. On any error it marks the run `failed` and saves the error message.
- Stuck runs: if a run has been `running` for more than about 15 minutes (for example, the server restarted), mark it failed the next time the dashboard loads.

---

## UI

- **Dashboard (`/`)**: a PRD form (title, a textarea, and a `.md`/`.txt` upload that is read in the browser and put into the textarea) plus a list of recent runs with status badges.
- **Run page (`/runs/[id]`)**: the Server Component loads the run and its steps. A small client component subscribes to Realtime for live updates. The page shows:
  - a timeline of the 4 stages (plus revision attempts) with status, time, and tokens; each stage expands to show its output;
  - a claims table (verdict colours, evidence, link to the source);
  - the final article rendered with `react-markdown` **without raw HTML** (blocks XSS), with numbered sources at the bottom, and "Copy markdown" / "Download .md" buttons.

---

## Security checklist (AGENTS.md rule 3)
- `ANTHROPIC_API_KEY` and `SUPABASE_SECRET_KEY` are server-only (no `NEXT_PUBLIC_`). Files that use them import `server-only`, so the build fails if they end up in browser code.
- Validate every Server Action input with Zod (PRD length limit, title length). Check the user's session server-side and set `user_id` from it, never from the form.
- Cost and abuse limits in `createRun`: at most 1 active run per user and a daily cap (for example 10 runs), checked in the database.
- RLS on every table, and the browser never gets service-role access.
- Markdown is rendered without raw HTML. External links get `rel="noopener noreferrer nofollow"`.
- Add security headers in `next.config.ts` (CSP, `X-Content-Type-Options`, `Referrer-Policy`).

## Performance (AGENTS.md rule 6)
- Realtime instead of polling. Server Components for the first page load. The indexes listed above.
- Prompt caching on repeated content. An effort level set for each agent, so easy stages cost fewer tokens.
- Token totals are saved per step and per run, so cost can be measured, not guessed.

---

## Build phases (each one ends with something you can test)

0. **Setup**: create the Supabase project and an Anthropic API key, add `.env.local`, and install `@anthropic-ai/sdk zod @langchain/langgraph @supabase/supabase-js @supabase/ssr react-markdown server-only` (dev: `vitest`). Read the Next 16 docs on Server Actions, `after()`, and `proxy.ts`.
1. **One agent, no database**: `lib/ai/client.ts`, `schemas.ts`, and the writer agent. Test with a script (`npx tsx scripts/try-writer.ts fixtures/sample-prd.md`). *Teaches the SDK and structured outputs.*
2. **Supabase**: migration, RLS, magic-link login, `proxy.ts`, and the dashboard form that saves a `runs` row.
3. **All four agents as plain functions** called one after another from a script, with step logging. *Teaches tool calling (web search) and source extraction.*
4. **Switch to LangGraph**: state, nodes, the conditional revise loop. *Teaches workflow orchestration.*
5. **Background run + live UI**: `createRun` + `after()` + Realtime timeline + article view.
6. **Verification polish**: claims table, source-ID checks in code, the style-editor marker guard, highlighting of unresolved claims.
7. **Hardening and deploy**: rate limits, stuck-run cleanup, security headers, error states, tests, deploy (Vercel + Supabase). Note: on serverless hosting, a background function has a time limit. If runs go over it, move `startPipeline` to a job runner like Inngest or Trigger.dev. The pipeline code stays the same, only the trigger changes.

**Tasks that will repeat (worth saving as skills, AGENTS.md rule 7):** "add a new agent node (schema + prompt + node + logging)" and "add a Supabase table with migration + RLS policies".

---

## Verification

- **Unit tests (Vitest)**: Zod schemas accept and reject sample JSON; `shouldRevise()` sends each state to the right next step; the pass/fail rule in `fact-checker`; the `[S#]` marker guard; `withStepLogging` with a mocked Supabase client.
- **Agent scripts**: run each agent on `fixtures/sample-prd.md` and check the output. The researcher must return real URLs pulled from the search results.
- **End to end**: `npm run dev` → log in → paste the sample PRD → watch the 4 stages go live on `/runs/[id]` → final article shows sources → refresh the page and check the history is still there.
- **Revision loop**: use a PRD fixture with a false claim planted in it and check that the fact-checker fails the draft, the writer runs again (attempt 2), and the run still finishes.
- **Security**: with two test users, user B can't see user A's run (direct URL and Realtime). The service-role key is not in the browser bundle (search `.next/static`). The rate limit blocks a second run while one is active.
- **Build**: `npm run lint` and `npm run build` pass.
- **Later**: a small eval set of 5 to 10 PRDs to compare prompt changes (`/claude-api build-eval`).
