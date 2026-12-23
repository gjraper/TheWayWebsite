---
description: Verify the site — typecheck, tests, build, screenshots of every route, console, a11y, budget, reduced motion
argument-hint: '[optional focus, e.g. "about page only" or "budget"]'
---

Verify the current working tree of The Way website.

1. Note the branch and `git status --short` so the report says exactly what was verified.
2. Delegate to the `qa-verifier` agent with the Agent tool. Brief it to run its full procedure
   (npm run check incl. check:dist; pre-render check; serve dist with the vercel.json headers/CSP via scripts/serve-csp.mjs; Playwright screenshots of every chapter route in
   `src/content/chapters.ts` plus a 404 path at 390×844 and 1440×900; console errors incl. CSP violations; a11y basics;
   page-turn/focus/announce; prefers-reduced-motion; ARCHITECTURE §6 budget; content sanity).
   Extra focus from the user, if any: $ARGUMENTS
3. Do not fix anything during verification. When the report comes back:
   - Show the verdict and the pass/fail table.
   - For each failure, name the owning agent (docs/AGENTS.md) and propose the fix as a next step.
     Ask whether to proceed with the fixes unless the user already asked you to fix and re-verify.
