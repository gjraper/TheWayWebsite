# Plan — The Way website

> Status log. Tick items in the same commit that completes them. `/status` summarises this file.
> Production is `main` on Vercel; nothing goes there without Greg's explicit OK.

**Current phase:** First Light, on `feature/first-light` (committed, not pushed yet). The previous
design, "The Book of The Way", stays untouched on `feature/animejs-animations`.

## First Light ([ADR 0007](decisions/0007-first-light.md), [DESIGN.md](DESIGN.md))

- [x] Design language, tokens, type (Commissioner, Newsreader), brush art, traced logo
- [x] The light: living sky, the line, reveals, painted page turn (`src/light/`, ARCHITECTURE §4)
- [x] Full / calm motion with the reader's own switch in the footer and menu
- [x] Shell (navigation, menu, footer) and Home
- [x] Tests for the page turn, the line, the next-service countdown, motion preference and every route
- [x] `check:dist`: size budgets, pre-rendered routes, images, missing files, CSP hash, words still to confirm
- [x] Docs describe First Light
- [x] Plan Your Visit, About Us, Calendar, Watch & Listen, Sister Churches, 404 rebuilt in First Light
- [x] Shared JavaScript back under 60 KB (57.5): About, Watch and Sister Churches load lazily like the Calendar
- [x] The line runs into the footer and writes the logo on every page (Greg's idea, 2026-12-21; replaces the cross that ended Home)
- [ ] Remove what the old design left behind: `Colophon`, `CrossRef`, `Plate`, `RedLetter`, `RibbonNav`, `RunningHead`, `TurnCorners`, `Verse` in `src/components/`; `public/images/textures/`; `the-way-ink.png`, `the-way-gilt.png`, `the-way-480.jpg` in `public/images/logo/`
- [ ] Update `CLAUDE.md`, `.claude/agents/` and `.claude/commands/` (they still describe the Book). A patch is prepared; it needs Greg's OK because these files steer Claude
- [ ] Full `/verify`: every route at 390, 820 and 1440 px, calm motion, no JavaScript, print
- [ ] Safari and Firefox; a real iPhone and a real Android phone
- [ ] Lighthouse: Performance ≥ 95, Accessibility 100, Best Practices 100, SEO 100
- [ ] **Greg decides** whether First Light replaces the Book
- [ ] Release: PR → `develop`, preview on phone and desktop, PR `develop` → `main` with Greg's OK, smoke test

## The Desk and the blog ([DESK.md](DESK.md), [ADR 0008](decisions/0008-the-desk.md))

A second small website where the people Greg chooses sign in with Google, change the words, keep the
calendar and write blog posts. Asked for by Greg on 2026-12-21.

- [x] Every word and fact in data files (`src/content/data/`), checked by one rulebook (`src/content/schema.ts`)
- [x] Blog: list, post page, photographs, share details; it stays out of the menu until there is a post
- [x] Cancelled services and events: crossed out with the word "Cancelled", and the next service skips them
- [x] The Desk itself: sign-in, allow-list, editing, review, publish, undo (`desk/`), with a trial mode on this computer
- [x] Two rounds of review (security, staff use, the website itself) and the findings fixed
- [ ] **Greg tries it** on this computer: `npm run desk` (DESK.md, "Trying it on this computer")
- [ ] First Light is live on `main` (the Desk changes files that exist only there)
- [ ] **Greg makes** the Google sign-in, the GitHub key and the second Vercel project (DESK.md, steps 2 to 5)
- [ ] Trial on the branch `desk-trial` with the real Google and GitHub, then on `main` (DESK.md, step 6)
- [ ] From then on: bring `main` into `develop` before new work, because the staff's words arrive on `main`

## Copy to confirm (Greg / pastor)

23 questions are open. They are in `src/content/data/to-confirm.json`; `npm run check:dist` lists them, and
the Desk shows them on its first screen with "Yes, this is right" and "Change it".

- [ ] **Events**: midweek Bible study, monthly prayer night, community meal, Christmas Eve, Watch Night: do they happen, when, where? Until confirmed they show "To be confirmed" and stay out of the calendar files. **Christmas Eve is first**
- [ ] **Plan Your Visit**: arrival time, order of service, parking, children, step-free entrance and restrooms, sign-up, music, giving, prayer after the service
- [ ] **Recent messages**: all four are placeholders; real titles, dates, speakers and video links
- [ ] **Watch & Listen**: can people comment and ask for prayer during the stream?

## Carried over from the hand-off

- [ ] **Local pre-push hook** (no paid CI): `.githooks/pre-push` runs `npm run check`; on a push to `main`, open questions in `to-confirm.json` should stop it. The checks themselves are done (`check:dist`). Optional: `npm run audit` with a local Lighthouse
- [ ] **Prayer / contact form (#7)**: Greg chooses. Free with a hosted form service: Web3Forms (250 a month, recommended) or Formspree (50 a month); it emails the pastor, no server of ours. Needs the pastor's email and the service added to the CSP
- [ ] **Online giving (#9)**: Greg chooses. Zeffy (no fees for nonprofits), PayPal charity rate, Zelle, or Stripe payment links; we would only link to the provider. Fees and limits were looked up on 2026-12-02: check again before deciding
- [x] **Git-based CMS (#12)**: this became the Desk, above
- [ ] **Drag to turn (#11)**: Greg liked it, but it was designed for the page curl. Pages now change with a tap, ← → or a swipe; ask Greg whether the brush should also follow the finger

## Backlog / ideas

- Domain, sitemap and `Sitemap:` line in `robots.txt` (see open questions)
- New app icon: the favicon is still the wooden cross from the old site; the brushed T of the logo would match
- `Church` JSON-LD for service time and address (`Event` JSON-LD is done on /calendar)
- Share image per chapter
- Sermon archive fed from the church's videos (likely needs an agent via `/new-agent`)
- Spanish translation of the Sister Churches page (one congregation worships in Spanish)
- Privacy-friendly analytics (only if Greg wants it)

## Open questions for Greg

1. **Production domain** — not obtained yet (Greg will provide it). When it arrives: set `site.url`
   in `src/content/site.ts` (or `VITE_SITE_URL` on Vercel), add a sitemap + `Sitemap:` line in
   `robots.txt`, and re-verify the Open Graph tags.
2. **Contact / prayer form** — do you want one? Which provider, and who receives the messages?
3. **Online giving** — which provider, if any?
4. **First Light or the Book** — which design goes live?

---

## History: the first redesign, "The Book of The Way" (2026-12)

The Vue rewrite and the first design. Items about the book, the curl and anime.js were replaced by
First Light; the stack, content, calendar, image pipeline and security headers carry on.

### Phase 0 — Branch and clean-up

- [x] Create `feature/vue-redesign` from `develop`
- [x] Remove the legacy generic agent kit (see [ADR 0005](decisions/0005-claude-native-agent-factory.md))
- [x] Keep the original site's copy and photos as the content source for migration

### Phase 1 — Docs and agent factory

- [x] [ARCHITECTURE.md](ARCHITECTURE.md) and [DESIGN.md](DESIGN.md) (source of truth)
- [x] [CLAUDE.md](../CLAUDE.md) — main session acts as orchestrator
- [x] Specialist agents in `.claude/agents/` and the roster in [AGENTS.md](AGENTS.md)
- [x] Slash commands: `/verify`, `/new-page`, `/content`, `/ship`, `/new-agent`, `/status`
- [x] [CONTENT.md](CONTENT.md) editor guide, this plan, ADRs 0001–0005, README

### Phase 2 — Vue scaffold

- [x] Vite 8 + Vue 3.5 + TypeScript 6 project, `vue-tsc` typecheck
- [x] vite-ssg entry (`src/main.ts`) pre-rendering every route
- [x] vue-router 5 with routes derived from `src/content/chapters.ts`
- [x] @unhead/vue 3 + `usePageMeta()` (title, description, canonical, Open Graph)
- [x] Vitest + @vue/test-utils + happy-dom; first tests (routes, chapter order)
- [x] npm scripts: `dev`, `build`, `preview`, `test`, `typecheck`, `images`, `check`
- [x] `vercel.json` (clean URLs, output `dist`), Node ≥ 22

### Phase 3 — Design system and page turn

- [x] `tokens.css`, `base.css`, `typography.css` per DESIGN.md §2
- [x] Desk + sheet shell in `App.vue`; mobile full-bleed below 640 px
- [x] Bible devices: RunningHead, ChapterOpening, Verse, RedLetter, Plate, CrossRef, `.columns`, Colophon
- [x] RibbonNav + ContentsPanel (keyboard, Esc, focus return)
- [x] TurnCorner prev/next links
- [x] Page-curl engine (`pageCurl.ts`, ADR 0006): bending 3-D strips, paper underside, cast shadow, 60 fps (replaced the View Transitions version)
- [x] Arrow keys, swipe, focus to `<h1>`, focus announces the page
- [x] Reduced-motion cross-fade
- [x] BookCover first-visit opening (CSS-only, `sessionStorage` skip, reduced-motion hidden)

### Phase 4 — Pages and content migration

Copy is kept **verbatim** from the old site.

- [x] `src/content/site.ts`, `sisterChurches.ts`, `chapters.ts`
- [x] Home (title page, Plate I, Heart of Our Community, Gather With Us, Join Us)
- [x] About (Plate II, Our Beliefs + Five Truths, Our Story, pastor, Join CTA)
- [x] Sister Churches (Plate III with credit, Growing Together, Extended Community)
- [x] 404 "A Blank Page"
- [x] Add-to-calendar file (now generated from `src/content/events.ts` → `/calendar/*.ics`)
- [x] Side-by-side copy diff against the old site — no text lost or altered

### Phase 5 — Production assets

- [x] Responsive AVIF/WebP/JPEG via `npm run images` (640/960/1280/1600, content-hashed names, blurred placeholders)
- [x] Compressed favicon set, apple-touch and PWA icons; transparent ink/gilt logo
- [x] Self-hosted variable fonts (@fontsource-variable: EB Garamond, Cormorant Garamond, Inter); no font CDN
- [x] Inline SVG icons (Font Awesome CDN removed)
- [x] Hashed, minified JS/CSS bundles
- [x] Critical CSS inlined via beasties
- [x] `vercel.json`: immutable cache headers for `/assets/*` and `/images/scenes/*`
- [x] `vercel.json`: security headers (CSP, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, frame-ancestors) — CSP with a hashed inline script, checked by `npm run check:dist` (ARCHITECTURE §5)
- Moved to the lists above: `robots.txt`, sitemap, web manifest

### Phase 6 — Verify

- [x] `npm run typecheck` clean
- [x] `npm run test` green
- [x] `npm run build` pre-renders every route
- [x] Screenshots of every route at 390×844 and 1440×900 reviewed (initial redesign)
- [x] No console errors; a11y basics pass; reduced motion verified
- [x] Budgets met (ARCHITECTURE §6): JS ≤ 60 KB gz, CSS ≤ 25 KB gz, 640-px AVIF ≤ 80 KB
- Moved to the lists above: Lighthouse: Performance ≥ 95, Accessibility 100, Best Practices 100, SEO 100

### Phase 7 — Release

- Moved to the lists above: PR `feature/vue-redesign` → `develop`
- Moved to the lists above: Greg reviews the Vercel preview on phone and desktop
- Moved to the lists above: Merge to `develop`
- Moved to the lists above: PR `develop` → `main` (Greg's explicit OK) → production deploy
- Moved to the lists above: Post-release smoke test on the production URL

### Afterwards

- [x] New chapters: Plan Your Visit, Calendar (events + .ics feed), Watch & Listen
- [x] Content-Security-Policy, `check:dist`, `npm run preview:csp`
- [x] anime.js scroll motion (branch `feature/animejs-animations`; replaced by `src/light/`)
