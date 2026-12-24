---
description: Commit the verified change, push the branch and open a PR to develop (asks before pushing)
argument-hint: '[optional PR title or note]'
---

Ship the current change of The Way website as a pull request to `develop`. Note from the user: $ARGUMENTS

1. Check state: current branch (`git branch --show-current`), `git status --short`,
   `git log --oneline origin/develop..HEAD`. If on `main` or `develop`, stop and propose a branch
   name (`feature/…`, `content/…`, `fix/…`) — never commit directly to those branches.
2. Make sure a passing verification exists for this exact tree; if not, run /verify first. Do not
   ship a FAIL unless Greg explicitly accepts the listed failures.
3. Delegate to `release-manager` with the Agent tool: stage only the intended paths, write a
   conventional commit (`content:`, `feat:`, `fix:`, `docs:`, `chore:`, `perf:`, `style:`), and
   prepare the PR body (summary, user-visible changes, files, verification table, open questions).
4. **Ask Greg before pushing**: show branch, commits and PR title, and wait for an explicit yes.
5. On yes: push the branch (`git push -u origin <branch>`, never force) and
   `gh pr create --base develop`. Report the PR URL and that Vercel will comment a preview URL.
6. Production (`develop` → `main`) is a separate, explicit request — never part of /ship.
