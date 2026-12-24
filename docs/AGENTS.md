# Agents — the agent factory

> How Claude Code works on this repository: one orchestrator (the main session) and a small team
> of specialist subagents, each owning a clear set of files. Maintained by the `agent-factory`
> agent; read by the orchestrator before delegating.

## How it fits together

- **The orchestrator is the main thread.** Claude Code subagents cannot spawn other subagents, so
  delegation only works from the main session. [CLAUDE.md](../CLAUDE.md) makes every session in
  this repo the orchestrator; `claude --agent orchestrator` starts a session whose system prompt
  is [.claude/agents/orchestrator.md](../.claude/agents/orchestrator.md) (the full manual).
- **Specialists** live in [.claude/agents/](../.claude/agents/). The orchestrator calls them with
  the Agent tool; Claude Code may also auto-delegate based on each agent's `description`.
- **Slash commands** in [.claude/commands/](../.claude/commands/) are repeatable workflows that
  drive the orchestrator: `/verify`, `/new-page`, `/content`, `/ship`, `/new-agent`, `/status`.

```mermaid
flowchart TD
    Greg([Greg / church staff]) -->|plain-language request| O[orchestrator<br/>main session]
    O -->|copy & facts| CE[content-editor]
    O -->|pages, components, routing| FE[frontend-engineer]
    O -->|tokens, motion, review| DS[design-steward]
    O -->|images, icons, fonts, perf| AO[asset-optimizer]
    O -->|check everything| QA[qa-verifier]
    O -->|branch, commit, PR, release| RM[release-manager]
    O -->|new agents & commands| AF[agent-factory]
    CE & FE & DS & AO & QA & RM & AF -->|hand-off report| O
    O -->|summary + questions| Greg
```

## Design source of truth

[DESIGN.md](DESIGN.md) ("First Light") and [ARCHITECTURE.md](ARCHITECTURE.md) decide how the site looks and is
built. If an agent file, command or old note still mentions the previous look ("Book of The Way",
page curl, leather, parchment, anime.js), those two documents win; fix the note.

## Roster

| Agent | Mission | Owns | Tools |
|---|---|---|---|
| [orchestrator](../.claude/agents/orchestrator.md) | Understand, plan, delegate, integrate, verify, summarise | `CLAUDE.md` (except routing table), `docs/PLAN.md`, `docs/ARCHITECTURE.md`, `docs/decisions/` | all (inherits) |
| [content-editor](../.claude/agents/content-editor.md) | Church words and facts, in the church's voice | `src/content/**` (except generated/`images.ts`; incl. `events.ts`, which generates `/calendar/*.ics`), `docs/CONTENT.md` | Read, Grep, Glob, Edit, Write, Bash |
| [frontend-engineer](../.claude/agents/frontend-engineer.md) | Vue app: pages, components, composables, routing, SEO, SSR-safety, a11y, tests | `src/main.ts`, `src/App.vue`, `src/router/**`, `src/pages/**`, `src/components/**`, `src/composables/**`, `src/lib/**`, `src/content/images.ts`, `tests/**`, `scripts/**` (except `brush-art.mjs`) | Read, Grep, Glob, Bash, Edit, Write |
| [design-steward](../.claude/agents/design-steward.md) | Guard the First Light language (the line, the light, the brush); tokens and motion; visual review | `docs/DESIGN.md`, `src/assets/styles/**`, `src/light/**` | Read, Grep, Glob, Bash, Edit, Write |
| [asset-optimizer](../.claude/agents/asset-optimizer.md) | Images, brush art, icons, fonts, performance budget | `assets-src/**`, `scripts/brush-art.mjs`, `public/images/**`, `public/favicon.ico`, `src/content/images.generated.json` (via `npm run images`) | Read, Grep, Glob, Bash, Edit, Write |
| [qa-verifier](../.claude/agents/qa-verifier.md) | Evidence-based pass/fail; never fixes | `.verify/` scratch only | Read, Grep, Glob, Bash |
| [release-manager](../.claude/agents/release-manager.md) | Branches, commits, PRs, releases; protects `main` | git history, PRs | Read, Grep, Glob, Bash |
| [agent-factory](../.claude/agents/agent-factory.md) | Create/maintain agents, commands, this file | `.claude/agents/**`, `.claude/commands/**`, `docs/AGENTS.md`, CLAUDE.md routing table | Read, Grep, Glob, Edit, Write |

`desk/**` (the staff's editing app, [DESK.md](DESK.md)) belongs to `frontend-engineer`; its security rules are in [ADR 0008](decisions/0008-the-desk.md) and are not loosened without Greg's OK. After staff have published, bring `main` into `develop` before new work.

Shared/config files — `package.json`, `vite.config.ts`, `vercel.json`, `tsconfig*.json`,
`index.html`, `.gitignore` — are changed by `frontend-engineer` (or `asset-optimizer` for cache
headers in `vercel.json`) **only on an explicit brief from the orchestrator**; new dependencies
need Greg's OK.

## Routing rules

1. Route by **what the user wants to change**, then by **file ownership**:

   | If the request is about… | Route to |
   |---|---|
   | what the site *says* (times, address, beliefs, captions, sister churches) | `content-editor` |
   | what the site *does* (new page, navigation, bug, SEO tags) | `frontend-engineer` |
   | how the site *looks or moves* | `design-steward` |
   | photos, logo, favicon, fonts, speed | `asset-optimizer` |
   | "does it work?" | `qa-verifier` |
   | publishing, PRs, what's live | `release-manager` |
   | a new kind of recurring work for Claude | `agent-factory` |

2. **Multi-agent requests** are split by owner. Typical order: content-editor ∥ asset-optimizer →
   frontend-engineer → design-steward review → qa-verifier → (release-manager on request).
3. **Parallelise** only when the agents' files don't overlap and neither needs the other's output.
4. **Trivial changes** (one known value, one typo) may be made by the orchestrator directly —
   ownership rules still apply to what is touched, and `/verify` still runs.
5. **Always verify last**; route each failure back to the owner of the failing file.
6. **Escalate to Greg**: theological wording, deleting content, new dependencies/services,
   anything touching `main` or production.

## Hand-off contract

Every specialist ends its run with exactly this block. The orchestrator relies on it to integrate
work; "none" is a valid entry, an omitted section is not.

```
## Summary
<1–3 sentences: what was done and the user-visible effect (or the verdict, for reviewers)>
## Files changed
- path — what changed and why          (or "none")
## Verification run
- command → result                     (typecheck/test/build, grep, sizes, screenshots…)
## Open questions
- item — who should decide/do it        (Greg, or another agent)
```

Briefs from the orchestrator to a specialist always contain: **Goal**, **Context**, **Scope**
(may touch / must not touch), **Acceptance criteria**, **Return** (this contract). Templates per
agent are in the orchestrator file.

## Adding or changing an agent

Run `/new-agent <the recurring need>` — it delegates to `agent-factory`, which:

1. Confirms the need is recurring and not covered by extending an existing agent.
2. Writes `.claude/agents/<name>.md` from its template: unique, specific `description`
   (drives auto-delegation), minimal `tools`, mission, when used, files owned, must-read docs,
   procedure, quality checklist, hand-off contract; 60–200 lines.
3. Registers it here (roster, ownership, routing rules, diagram), in the CLAUDE.md routing table,
   and in the orchestrator's classification table and delegation templates.
4. Adjusts neighbouring agents' ownership lists so no file has two owners.
5. Dry-runs three example requests through the routing table.

New agent files are loaded at the start of the next Claude Code session (or via `/agents`).
