---
description: Create or update a specialist agent / slash command for a new recurring need (via agent-factory)
argument-hint: '<the recurring need, e.g. "keep a sermon archive page updated from Facebook videos">'
---

New recurring need: **$ARGUMENTS**

1. Restate the need and list 2–3 real example requests Greg would make.
2. Check docs/AGENTS.md: is an existing agent already responsible? If extending it is enough,
   say so and brief the change instead of a new agent.
3. Delegate to `agent-factory` with the Agent tool. Brief: the need, the example requests, the
   files likely involved, and that it must follow its template (unique description, minimal tools,
   must-read docs, hand-off contract) and register the result in docs/AGENTS.md, the CLAUDE.md
   routing table and the orchestrator's classification table + delegation templates.
4. Review the hand-off: check the routing dry-run and that no file ownership overlaps.
5. Summarise for Greg: what was created, when it will be used, and how to invoke it directly.
   Note that new agents are picked up by Claude Code on the next session (or via /agents).
