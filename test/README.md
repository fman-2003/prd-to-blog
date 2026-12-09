# Tests

Three kinds of test, from fastest to most real.

| Kind | Command | What it checks | Needs |
|---|---|---|---|
| Unit | `npm run test:unit` | One function or module in `lib/` on its own: validation, the agents' prompts and guards, the pipeline graph, cost maths. Claude and Supabase are faked. | Nothing |
| Functional | `npm run test:functional` | One feature from the outside: Server Actions, the auth callback, the proxy's redirects, and each component in a fake browser (jsdom). | Nothing |
| End-to-end | `npm run test:e2e` | The real app in a real browser (Chromium), with real Supabase auth, database, RLS and Realtime. | `.env.local` |

`npm test` runs unit and functional together (both use Vitest).

## Where things are

- `**/*.test.ts` and `**/*.test.tsx`: Vitest tests, next to the file they test. A `.test.tsx` file starts with `// @vitest-environment jsdom`, which gives it a fake browser.
- `test/`: shared helpers for Vitest: `fake-supabase.ts` (a fake database client that records queries), `fixtures.ts` (sample research, drafts, steps), `setup.ts`.
- `e2e/`: Playwright tests. `fixtures.ts` gives every test a new signed-in user; `helpers.ts` creates users and puts runs in the database.

## End-to-end notes

- `npm run test:e2e` builds the app and starts it on port 3100. Run `npx playwright install chromium` once first.
- Each test makes a temporary user (`e2e-…@example.com`) in the Supabase project from `.env.local` and deletes it afterwards, with all its data. No email is sent: the test uses the magic link's token directly.
- No test calls Claude, except `e2e/full-pipeline.spec.ts`, which is skipped unless you ask for it, because it costs money:
  `E2E_FULL_PIPELINE=1 npm run test:e2e -- full-pipeline`
- To test a deployed preview instead of a local build: `E2E_BASE_URL=https://… npm run test:e2e`.
- When a test fails, `npx playwright show-report` shows a screenshot and a step-by-step trace.
