# The Way Praise and Worship — website

The website of **The Way Praise and Worship**, a nondenominational church at
11010 Georgian Dr, Austin, TX 78753. Sunday worship at 9am, in person and on
[Facebook Live](https://www.facebook.com/thewaypraise/).

**Visit it: [thewaypraise.vercel.app](https://thewaypraise.vercel.app)**

The design is called **"First Light"**: the site is a Sunday morning, from the dark before dawn to
nine o'clock. One line of ink runs on from the hand-lettered logo and leads through every page, one
living sky stands behind them all, and pages change under broad brush strokes. It is built with
Vue 3, TypeScript and Vite, pre-rendered to static HTML with vite-ssg, and hosted on Vercel. The
animation is hand-written (no library) and the site is complete without it.

Six chapters: Home, Plan Your Visit, About Us, Calendar, Watch & Listen, Sister Churches; and a blog,
which appears in the menu with its first post.

**The Desk** (`desk/`) is a companion site where church staff sign in with Google to change the words,
keep the calendar and write blog posts, without touching code. How to try it and how to put it online:
[docs/DESK.md](docs/DESK.md).

## Quick start

Requires **Node.js 22 or newer**.

```bash
npm install
npm run dev        # open http://localhost:5173
```

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Development server with hot reload (http://localhost:5173) |
| `npm run build` | Type-check and build the pre-rendered site into `dist/` |
| `npm run preview` | Serve the built `dist/` locally |
| `npm run test` | Run the Vitest unit tests |
| `npm run typecheck` | Type-check with `vue-tsc` |
| `npm run images` | Regenerate photos, logo, brush art and icons in `public/images` (run after adding or replacing a photo) |
| `npm run desk` | Try the Desk on this computer (http://localhost:5299); the first time, run `npm install --prefix desk` |
| `npm run desk:test` | Type-check, tests and a walk through the Desk in a browser |
| `npm run check` | Typecheck + tests + build + checks on the result (sizes, security policy, missing files) — run before every pull request |

## Where things are

- **Words and facts** (service time, address, beliefs, events, sister churches): `src/content/data/` — see
  [docs/CONTENT.md](docs/CONTENT.md) for a "I want to change… → edit this" table.
- **Pages and components**: `src/pages/`, `src/components/`, `src/composables/`.
- **Everything that moves**: `src/light/` (sky, line, reveals, page turn).
- **Design tokens and styles**: `src/assets/styles/`.
- **Original photos**: `assets-src/images/` (processed into `public/images/`).

## Deploying (Vercel)

- Framework preset **Vite**, build command `npm run build`, output directory `dist`, Node 22+.
- Branches: `main` = production, `develop` = integration, `feature/*` / `content/*` / `fix/*` =
  work. Every pushed branch and pull request gets a Vercel **preview** URL.
- Flow: work branch → pull request into `develop` → check the preview → pull request
  `develop` → `main` to publish to production.
- `vercel.json` sets clean URLs, long-lived caching for hashed assets and images, and security headers.

## Working with Claude

This repository is set up for [Claude Code](https://claude.com/claude-code). You don't need to
know which file to edit — describe what you want.

- **Just ask.** Open Claude Code in the repo folder (`claude`) and describe the change. Per
  [CLAUDE.md](CLAUDE.md), the session acts as the **orchestrator**: it reads the docs, plans,
  hands work to specialist agents, checks the result and summarises it for you. It will ask
  before anything risky (rewording beliefs, deleting content, publishing to production).
- **Or start the orchestrator explicitly:** `claude --agent orchestrator` starts a session whose
  main thread runs the orchestrator prompt in
  [.claude/agents/orchestrator.md](.claude/agents/orchestrator.md). (The orchestrator must be the
  main session — Claude Code subagents can't delegate to other subagents.)

Example requests:

- "Change the service time to 10am."
- "Add a page for events."
- "Replace the About photo with the new one from Sunday."
- "Add New Life Church in Round Rock to Sister Churches — they meet Sundays at 11."
- "Does everything still work on phones?"
- "Publish this." (opens a pull request; production only when you say so)

Slash commands:

| Command | Use it to… |
|---|---|
| `/content <change>` | Change words or facts in plain English |
| `/new-page <name and purpose>` | Add a new chapter (page) |
| `/verify` | Typecheck, test, build, screenshot every page, check speed and accessibility |
| `/ship` | Commit, push the branch and open a pull request to `develop` (asks first) |
| `/status` | See the branch, recent commits, open PRs and the plan |
| `/new-agent <need>` | Create a new specialist agent for a recurring kind of work |

The specialist agents (content editor, frontend engineer, design steward, asset optimizer,
QA verifier, release manager, agent factory) are described in [docs/AGENTS.md](docs/AGENTS.md).

## Documentation

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — stack, structure, data flow, build, performance budget
- [docs/DESIGN.md](docs/DESIGN.md) — the First Light design language: colour, type, the line, the light, motion
- [docs/CONTENT.md](docs/CONTENT.md) — where every piece of copy lives; tone of voice
- [docs/DESK.md](docs/DESK.md) — the Desk: what it does, trying it, setting it up, when something goes wrong
- [docs/DOMAIN.md](docs/DOMAIN.md) — the plan for a web address of the church's own
- [docs/FOUND.md](docs/FOUND.md) — how people find the church on Google and maps, and what only the church can do for that
- [docs/AGENTS.md](docs/AGENTS.md) — the agent factory: roster, routing, hand-off contract
- [docs/PLAN.md](docs/PLAN.md) — plan, status, backlog, open questions
- [docs/decisions/](docs/decisions/) — architecture decision records
