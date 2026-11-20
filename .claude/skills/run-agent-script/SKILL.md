---
name: run-agent-script
description: Run one AI agent (writer, researcher, fact-checker, style editor) from the terminal on a PRD fixture and check its output and cost. Use when testing an agent or prompt change, or when the user says "try the writer", "run the agent", or "test the prompt".
---

# Run an agent script

Agent scripts live in `scripts/try-<agent>.ts` and test fixtures in `fixtures/`.

1. **Check the key is set** without printing it: `grep -c "^ANTHROPIC_API_KEY=." .env.local`.

2. **Typecheck first** (free): `npm run typecheck`.

3. **Run it** (costs real money, a few cents per call):
   `npm run agent scripts/try-<agent>.ts fixtures/sample-prd.md`
   The `agent` npm script runs `tsx --env-file=.env.local --conditions=react-server`. The `react-server` condition is needed because `lib/` files import `server-only`, which throws without it.

4. **Check the output:**
   - The content follows the PRD and invents no numbers, quotes or customers.
   - Internal PRD details (ticket ids, owners, open questions) are left out.
   - The cost line: `tokens: X in (Y cache read, Z cache write), N out`. On a repeat run within 5 minutes, cache read should cover most of the input. If it stays 0, something in the prompt prefix is changing between calls (a date, an id, reordered JSON).

5. **Report** the result, time and token counts to the user. Opus 5.5 costs $4 per million input tokens and $20 per million output tokens; cache reads cost about 10% of the input price.

## Running the whole pipeline

`npm run agent scripts/try-pipeline.ts <runId>` runs the LangGraph pipeline on a **queued** run and prints each step (`writer #2` means a revision), time and tokens, then the article. It costs about $0.65 to $0.85 per run, mostly from the researcher's web search, more when the writer has to revise. It changes the run to `completed` or `failed`, so each run can only be processed once.

Fixtures: `sample-prd.md` (good), `thin-prd.md` (very little information) and `flawed-prd.md` (planted errors). `fixtures/README.md` lists what each tests and what a good result looks like; compare the article and the run's fact-check against it.

Queue a fresh run from a fixture (dev only; uses the account of the latest run), then process it:
```
ID=$(npm run --silent agent scripts/queue-run.ts fixtures/sample-prd.md | tail -1)
npm run agent scripts/try-pipeline.ts "$ID"
```

Run `npm test` first (free): it checks the code-side rules.

## Writing a new script

Copy `scripts/try-writer.ts`. Keep the `async function main()` wrapper, because the project is not an ES module, so top-level `await` fails.
