# Redesign plan — "The Book of The Way" in Vue

> Status log for the rewrite of the static site into a Vue 3 + vite-ssg app. Work happens on
> `feature/vue-redesign` (branched from `develop`); production is `main` on Vercel.
> Tick items in the same commit that completes them. `/status` summarises this file.

**Current phase:** 2 — Vue scaffold (Phases 2–5 are being built in parallel on the branch).

## Phase 0 — Branch and clean-up

- [x] Create `feature/vue-redesign` from `develop`
- [x] Remove the legacy generic agent kit (see [ADR 0005](decisions/0005-claude-native-agent-factory.md))
- [x] Keep the original site's copy and photos as the content source for migration

## Phase 1 — Docs and agent factory

- [x] [ARCHITECTURE.md](ARCHITECTURE.md) and [DESIGN.md](DESIGN.md) (source of truth)
- [x] [CLAUDE.md](../CLAUDE.md) — main session acts as orchestrator
- [x] Specialist agents in `.claude/agents/` and the roster in [AGENTS.md](AGENTS.md)
- [x] Slash commands: `/verify`, `/new-page`, `/content`, `/ship`, `/new-agent`, `/status`
- [x] [CONTENT.md](CONTENT.md) editor guide, this plan, ADRs 0001–0005, README

## Phase 2 — Vue scaffold

- [x] Vite 8 + Vue 3.5 + TypeScript 6 project, `vue-tsc` typecheck
- [x] vite-ssg entry (`src/main.ts`) pre-rendering every route
- [x] vue-router 5 with routes derived from `src/content/chapters.ts`
- [x] @unhead/vue 3 + `usePageMeta()` (title, description, canonical, Open Graph)
- [x] Vitest + @vue/test-utils + happy-dom; first tests (routes, chapter order)
- [x] npm scripts: `dev`, `build`, `preview`, `test`, `typecheck`, `images`, `check`
- [x] `vercel.json` (clean URLs, output `dist`), Node ≥ 22

## Phase 3 — Design system and page turn

- [x] `tokens.css`, `base.css`, `typography.css` per DESIGN.md §2
- [x] Desk + sheet shell in `App.vue`; mobile full-bleed below 640 px
- [x] Bible devices: RunningHead, ChapterOpening, Verse, RedLetter, Plate, CrossRef, `.columns`, Colophon
- [x] RibbonNav + ContentsPanel (keyboard, Esc, focus return)
- [x] TurnCorner prev/next links
- [x] Page-curl engine (`pageCurl.ts`, ADR 0006): bending 3-D strips, paper underside, cast shadow, 60 fps (replaced the View Transitions version)
- [x] Arrow keys, swipe, focus to `<h1>`, focus announces the page
- [x] Reduced-motion cross-fade
- [x] BookCover first-visit opening (CSS-only, `sessionStorage` skip, reduced-motion hidden)

## Phase 4 — Pages and content migration

Copy is kept **verbatim** from the old site.

- [x] `src/content/site.ts`, `sisterChurches.ts`, `chapters.ts`
- [x] Home (title page, Plate I, Heart of Our Community, Gather With Us, Join Us)
- [x] About (Plate II, Our Beliefs + Five Truths, Our Story, pastor, Join CTA)
- [x] Sister Churches (Plate III with credit, Growing Together, Extended Community)
- [x] 404 "A Blank Page"
- [x] Add-to-calendar file (now generated from `src/content/events.ts` → `/calendar/*.ics`)
- [x] Side-by-side copy diff against the old site — no text lost or altered

## Phase 5 — Production assets

- [x] Responsive AVIF/WebP/JPEG via `npm run images` (640/960/1280/1600, content-hashed names, blurred placeholders)
- [x] Compressed favicon set, apple-touch and PWA icons; transparent ink/gilt logo
- [x] Self-hosted variable fonts (@fontsource-variable: EB Garamond, Cormorant Garamond, Inter); no font CDN
- [x] Inline SVG icons (Font Awesome CDN removed)
- [x] Hashed, minified JS/CSS bundles
- [x] Critical CSS inlined via beasties
- [x] `vercel.json`: immutable cache headers for `/assets/*` and `/images/scenes/*`
- [x] `vercel.json`: security headers (CSP, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, frame-ancestors) — CSP with a hashed inline script, checked by `npm run check:dist` (ARCHITECTURE §5)
- [ ] `robots.txt`, sitemap, web manifest

## Phase 6 — Verify

- [x] `npm run typecheck` clean
- [x] `npm run test` green
- [x] `npm run build` pre-renders every route
- [x] Screenshots of every route at 390×844 and 1440×900 reviewed (initial redesign)
- [x] No console errors; a11y basics pass; reduced motion verified
- [x] Budgets met (ARCHITECTURE §6): JS ≤ 60 KB gz, CSS ≤ 25 KB gz, 640-px AVIF ≤ 80 KB
- [ ] Lighthouse: Performance ≥ 95, Accessibility 100, Best Practices 100, SEO 100

## Phase 7 — Release

- [ ] PR `feature/vue-redesign` → `develop`
- [ ] Greg reviews the Vercel preview on phone and desktop
- [ ] Merge to `develop`
- [ ] PR `develop` → `main` (Greg's explicit OK) → production deploy
- [ ] Post-release smoke test on the production URL

## In progress (see docs/HANDOFF.md §2)

- [x] A. New chapters: Plan Your Visit, Calendar (events + .ics feed), Watch & Listen — placeholder copy marked `TODO(content)`; unconfirmed events `draft: true`
  - [ ] Greg / pastor: replace the `TODO(content)` placeholders (`grep -rn 'TODO(content)' src/content`) and remove `draft: true` from confirmed events
- [x] B. Content-Security-Policy — `vercel.json`; beasties switched to its default (CSP-safe) preload mode; `check:dist` hash check; `npm run preview:csp` serves dist with the real headers
- [ ] C. Local pre-push checks (no paid CI) + optional local Lighthouse
- [ ] D. Drag to turn
- [ ] E. Prayer form (#7) / giving (#9) — waiting on Greg's choice
- [ ] F. Git-based CMS (#12) — after launch

## Scroll motion (anime.js) — branch `feature/animejs-animations`

- [x] Vendored anime.js agent skill (`.agents/skills/animejs`, `skills-lock.json`)
- [x] Lazy motion layer `src/motion/` (ARCHITECTURE §4a): order of service unfolds, red letters written in, red-letter days ripple, fleurons bloom
- [ ] Check the effects in Firefox and Safari and on a real phone (built and tested in Chrome only)

## Backlog / ideas

- Sermon archive chapter fed from the church's YouTube/Facebook videos (likely needs an agent via `/new-agent`)
- Contact / prayer-request form via a hosted form service (no backend)
- Spanish translation of the Sister Churches page (one sister congregation worships in Spanish)
- Pre-rendered Open Graph images per chapter (title page style)
- Structured data: `Church` JSON-LD for service time and address (`Event` JSON-LD done on /calendar)
- Home facts-first on phones: address and Facebook Live link are ~1,400 px down at 390×844 (DESIGN §1.3) — needs a layout decision
- Home's first page turn shows 2 frames > 50 ms at 4× CPU (pre-existing); check on a real phone
- Page-curl copy sits 24 px high below a scrolled-past chapter opening (spacer in `cloneVisible` ignores a child's collapsing bottom margin) — small jump at turn start
- Check the About ↔ Calendar/Home turns on real hardware (headless showed one GPU-bound 133–150 ms frame)
- Privacy-friendly analytics (only if Greg wants it)

## Open questions for Greg

1. **Production domain** — not obtained yet (Greg will provide it). When it arrives: set `site.url`
   in `src/content/site.ts` (or `VITE_SITE_URL` on Vercel), add a sitemap + `Sitemap:` line in
   `robots.txt`, and re-verify the Open Graph tags.
2. **Contact form** — do you want one? If yes, which provider (e.g. Formspree,
   Basin or a Google Forms embed) and who receives the messages?
