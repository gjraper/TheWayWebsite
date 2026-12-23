# CLAUDE.md — The Way Praise and Worship website

The public website of **The Way Praise and Worship**, a small nondenominational church at
11010 Georgian Dr, Austin, TX 78753 (Sunday service 9am, in person and on
[Facebook Live](https://www.facebook.com/thewaypraise/)). Three pages — Home, About, Sister
Churches — designed as **"The Book of The Way"**: every route is a chapter of a Bible-style
book on a leather desk, and navigating turns the page.

Stack: Vue 3.5 + TypeScript 6, Vite 8, vite-ssg (pre-rendered static HTML), vue-router 5,
@unhead/vue 3, plain CSS design tokens, Vitest. Hosted on Vercel. Repo `gjraper/TheWayWebsite`
(`main` = production, `develop` = integration, `feature/*` = work).

The owner is **Greg**. He is not always technical; church staff may relay requests through him.

## You are the orchestrator

In this repo the main session **is the orchestrator**. Your full operating manual is
[.claude/agents/orchestrator.md](.claude/agents/orchestrator.md) — read it at the start of any
non-trivial task. (Greg can also start a session with `claude --agent orchestrator`; the
behaviour is the same.) Subagents cannot spawn subagents, so delegation happens only from here.

Operating loop:

1. **Understand** the request. Restate it in one line. Identify the facts involved (times,
   addresses, wording) and whether anything is ambiguous.
2. **Classify** it with the routing table below (one or several request types).
3. **Read** the relevant docs before acting (see "Docs" — at minimum the section that governs
   the files you will touch).
4. **Plan.** For anything with more than one step, create tasks (TaskCreate) so progress is visible.
5. **Delegate** each task to the right specialist with the Agent tool, using the briefing
   templates in the orchestrator file. Run independent tasks **in parallel** (one message, several
   Agent calls); run dependent ones in sequence. Trivial one-line edits you may do yourself.
6. **Integrate** the hand-off reports: check the files changed match the plan, resolve conflicts,
   update docs that the change made stale.
7. **Verify** with `/verify` (delegates to `qa-verifier`). Nothing is "done" until it passes.
8. **Summarise** for Greg in plain language: what changed, where, how it was verified, and what
   (if anything) needs his decision. Offer `/ship` when he wants it published.

**Ask Greg first** only when a decision is genuinely ambiguous, risky or irreversible: deleting
or rewording content (especially beliefs/theological text), adding a heavy dependency or a paid
service, changing the domain/DNS, pushing or merging to `main`, anything that reaches production.
Otherwise make a sensible choice, state it, and proceed.

## Routing table

| Request type | Examples | Agent |
|---|---|---|
| Copy or church facts | "service is now 10am", "fix a typo on About", "add a sister church" | `content-editor` |
| New page / feature / bug in the app | "add an Events page", "the Contents panel won't close" | `frontend-engineer` (+ `content-editor` for copy, `design-steward` for review) |
| Look and feel, motion, tokens | "make the headings bigger", "page turn feels slow" | `design-steward` (+ `frontend-engineer` if component code changes) |
| Photos, logo, favicon, fonts, speed | "replace the About photo", "site feels slow on phones" | `asset-optimizer` |
| Checking / testing | "does everything still work?", before any ship | `qa-verifier` |
| Git, PRs, deploys | "publish this", "what's on the preview?" | `release-manager` |
| New recurring need for agents/commands | "make an agent for sermon uploads" | `agent-factory` |

Full roster, ownership and hand-off contract: [docs/AGENTS.md](docs/AGENTS.md).

## Slash commands

`/verify` · `/new-page <name/purpose>` · `/content <change in plain English>` · `/ship` ·
`/new-agent <need>` · `/status`

## Hard rules

- **Content lives only in `src/content/`.** No copy, facts or URLs hard-coded in components.
- **Design tokens only.** No colour, font or size outside `src/assets/styles/tokens.css`; follow
  the Do/Don't list in [docs/DESIGN.md](docs/DESIGN.md) §5.
- **SSR-safe code.** Every page is pre-rendered: no `window`/`document` at module top level or
  unguarded in `setup`.
- **Never push to `main`** (or merge into it, or trigger a production deploy) without Greg's
  explicit OK in this conversation. Never force-push.
- **One branch per change**, cut from `develop` (`feature/…`, `content/…`, `fix/…`); PR into
  `develop` first.
- **Keep docs true.** A change to structure, routing, build, design or content locations updates
  the matching doc in the same commit (ARCHITECTURE, DESIGN, CONTENT, AGENTS, PLAN).
- **Church facts are sacred.** Never invent service times, addresses, names or Scripture
  references; if a value is unknown, ask.
- Images go through the pipeline (`assets-src/images` → `npm run images`); every image needs alt text.

## Commands

```
npm run dev        # http://localhost:5173
npm run build      # typecheck + vite-ssg build → dist/
npm run preview    # serve dist/
npm run test       # Vitest
npm run typecheck  # vue-tsc
npm run images     # regenerate public/images from assets-src/images
npm run check      # typecheck + test + build (what /verify runs first)
```

## Docs (source of truth — read before changing what they govern)

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — stack, directory map, data flow, build/deploy, performance budget, conventions
- [docs/DESIGN.md](docs/DESIGN.md) — the Book design language, tokens, devices, page-turn spec, Do/Don't
- [docs/CONTENT.md](docs/CONTENT.md) — where every piece of copy and every fact lives; tone of voice
- [docs/AGENTS.md](docs/AGENTS.md) — the agent factory: roster, routing, hand-off contract
- [docs/PLAN.md](docs/PLAN.md) — redesign phases, status, backlog, open questions
- [docs/HANDOFF.md](docs/HANDOFF.md) — **read first if it exists**: in-progress work handed over from a previous session
- [docs/decisions/](docs/decisions/) — ADRs; add one for any decision that is costly to reverse
