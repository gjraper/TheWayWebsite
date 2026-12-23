---
description: Show where things stand — branch, uncommitted work, recent commits, PRs and open plan items
---

Give Greg a short status report for The Way website. Do this yourself (no delegation needed); do
not change anything.

1. Run: `git branch --show-current`, `git status --short`, `git log --oneline -n 8`,
   `git log --oneline origin/develop..HEAD` (commits not yet in develop; skip if no remote).
2. If `gh` is available and authenticated: `gh pr list --limit 5` and `gh pr status`.
3. Read docs/PLAN.md: the current phase, unchecked items in the current and next phase, and the
   "Open questions for Greg".
4. Report in plain language, in this order:
   - **Branch** and whether there is uncommitted work (list files briefly).
   - **Recent commits** (one line each).
   - **Pull requests** open, with preview links if known.
   - **Plan**: current phase, next 3–5 open items.
   - **Waiting on Greg**: open questions.
   - **Suggested next step** (one line).
