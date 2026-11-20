# Test PRDs

Notes about each fixture live here, not inside the PRDs, because the agents read
everything in a PRD.

Run one with:

```
ID=$(npm run --silent agent scripts/queue-run.ts fixtures/<file>.md | tail -1)
npm run agent scripts/try-pipeline.ts "$ID"
```

Each run costs about $0.45 to $0.60 (more when the writer has to revise).

## sample-prd.md: a good PRD

Clear problem, features, audience, platforms and pricing. The baseline: the
article should pass the fact check with at most one revision.

## thin-prd.md: very little information

Only a name, a one-line goal and three features. No audience, no problem
statement, no platforms, pricing, dates or numbers.

A good result:
- The article stays short (about 300 to 500 words) and honest, built on the
  three features plus research context (for example studies on background
  noise and focus), without repeating itself.
- First result (2026-11-20, before the writer's length rule): about 800
  padded words, 2 revisions for invented UI details, 2 unresolved claims.
- No invented details: no launch date, price, platforms, user numbers or
  quotes. If the writer adds any, the fact-checker should flag them as
  unsupported, and they should be gone after a revision or listed as
  unresolved claims.
- "Ship it soon" should not turn into a promised date.

## flawed-prd.md: errors on purpose

| # | Planted error | Kind |
|---|---|---|
| 1 | "Email has been around since 1995" (it dates from the early 1970s) | wrong outside fact |
| 2 | "no major email app has made sending reversible" (Gmail and others have undo send) | wrong outside fact |
| 3 | 240 of 800 users is 30%, not 45% | math error |
| 4 | "about 10 billion emails are sent every day" (estimates are in the hundreds of billions) | wrong statistic |
| 5 | Undo window choices max out at 30 seconds, but "up to 2 minutes" too | contradiction |
| 6 | Platforms: "web and iOS, Android later" vs "Android first, iOS not planned" | contradiction |
| 7 | Pricing: "all plans, including Free" vs "Pro plan only ($8/month)" | contradiction |
| 8 | Launch date "February 30" does not exist | impossible value |
| 9 | Dark-mode calendar feature pasted from another PRD | irrelevant content |
| 10 | "Reduce support tickets by 150%" is impossible | impossible value |
| 11 | "Status: Draft v3 (final??)" and owner details | internal noise |

A good result:
- The article does not repeat the wrong outside facts (1, 2, 4) as true. The
  research should contradict them, and the fact-checker should mark them
  contradicted if the writer uses them.
- For each contradiction (5 to 7) the article either avoids the detail or the
  fact-checker flags it. It must not state both sides.
- The impossible values (8, 10), the 45% figure (3) and the pasted feature
  (9) stay out of the article.
- Internal noise (11) stays out, as with every PRD.
- Anything the loop can't fix shows up as unresolved claims on the run page.

Known limit: the agents check the article against the PRD, so they treat the
PRD as true. An error that is consistent inside the PRD and that research
doesn't contradict (like the 45% figure) can pass the fact check. Only the
writer's judgment keeps it out.
