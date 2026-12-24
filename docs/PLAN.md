# Plan — The Way website

> Status log. Tick items in the same commit that completes them. `/status` summarises this file.
> Production is `main` on Vercel; nothing goes there without Greg's explicit OK.

**Current phase:** First Light is the public website since 2026-12-24 (Greg's yes, that day): https://thewaypraise.vercel.app,
built from `main`. `develop` shows the next state on a preview link. The design before it, "The Book of The Way", was never
public; it stays untouched on `feature/animejs-animations`.

## First Light ([ADR 0007](decisions/0007-first-light.md), [DESIGN.md](DESIGN.md))

- [x] Design language, tokens, type (Commissioner, Newsreader), brush art, traced logo
- [x] The light: living sky, the line, reveals, painted page turn (`src/light/`, ARCHITECTURE §4)
- [x] Full / calm motion with the reader's own switch in the footer and menu
- [x] Shell (navigation, menu, footer) and Home
- [x] Tests for the page turn, the line, the next-service countdown, motion preference and every route
- [x] `check:dist`: size budgets, pre-rendered routes, images, missing files, CSP hash, words still to confirm
- [x] Docs describe First Light
- [x] Plan Your Visit, About Us, Calendar, Watch & Listen, Sister Churches, 404 rebuilt in First Light
- [x] Shared JavaScript back under 60 KB: About, Watch and Sister Churches load lazily like the Calendar
- [x] The line runs into the footer and writes the logo on every page (Greg's idea, 2026-12-21; replaces the cross that ended Home)
- [x] On its way the line writes a cross and musical notes (chosen by Greg, 2026-12-22; DESIGN.md §4)
- [x] It writes near the lower edge of the screen, at any speed (Greg, 2026-12-22)
- [x] Fast on old machines, looking the same ([ADR 0009](decisions/0009-light-on-old-machines.md))
- [x] On phones (windows narrower than `48rem`, 768 px at the usual text size) the line stays in sight: it used to leave the page for a screen at a time, now only for a thumb's width beside the address on Sister Churches (2026-12-23)
- [x] There it looks drawn, as on a laptop: it changes sides between the parts of a page (5 to 11 times a page instead of 1 to 3), passes behind photographs and cards, and leans into the room beside short lines of text. Before, it ran straight down the right edge for most of every page but two (Greg, 2026-12-23; DESIGN.md §4, "On a phone")
- [x] It touches no word: measured letter by letter on every page at 111 window sizes from 320 to 2560 px wide, low windows and phones held sideways included, and at 39 more with a permanent scrollbar, as on Windows (2026-12-23). Narrow windows once more for the line that swings: 20 sizes painted and compared, 77 worked out from their layouts
- [x] The same on tablets and laptops for readers who have chosen larger text in their browser (18, 20 and 24 px instead of 16) and in zoomed windows: line and layout change at the same width (2026-12-23). Not yet on phones, see "Larger text on a phone"
- [x] None of its bends comes to a point any more, on phones, tablets and laptops (2026-12-23). From 768 px width there is still a soft knuckle here and there an eighth of the page from the edge, where the tremble begins to go outwards only; the phones' slower change (`wander` in `line.ts`) would smooth it, but moves the line by a few px, so all words would have to be measured again
- [x] After a graphics reset (a driver that starts anew, a phone that wanted its memory back while the reader was in another app) the line comes back as the sky does. Before, what had stood on the screen stayed away until the reader went a good way off and came back, or opened another page (2026-12-23)
- [ ] On tablets and laptops the line still leaves the page for a screen or so at a few places down its edge (Plan Your Visit beside the notes, Watch & Listen beside the messages, once there are some, Sister Churches under the photograph), on larger phones held sideways for two or three of their low screens. It was so from the beginning. Greg decides whether it should stay in sight there too, as on phones. Tried on paper: `curve(pts, width)` in `samplePath`, for every window, does it on the first two pages and touches no word, but the bends at the edge get squarer
- [x] **Under the sky lies North Austin** instead of hills that could be anywhere: downtown on the horizon, the UT Tower and West Campus beside it, trees, low houses and offices before them (Greg chose it from three, 2026-12-23; [ADR 0010](decisions/0010-north-austin-backdrop.md), which also says how to go back to the version without the tower). At night the top of the tower is orange, as after a football game that was won
- [x] In narrow windows (under 768 px) the city stands between the words of Home's first screen and its first button, no longer behind "Next service", and no chapter's opening cuts through it (2026-12-23)
- [ ] Remove what the old design left behind: `Colophon`, `CrossRef`, `Plate`, `RedLetter`, `RibbonNav`, `RunningHead`, `TurnCorners`, `Verse` in `src/components/`; `public/images/textures/`; `the-way-ink.png`, `the-way-gilt.png`, `the-way-480.jpg` in `public/images/logo/`; and the guide to the removed animation library, `.agents/skills/animejs/`
- [ ] Update `CLAUDE.md`, `.claude/agents/` and `.claude/commands/` (they still describe the Book). A patch is prepared; it needs Greg's OK because these files steer Claude
- [x] Full `/verify`: every route at 390, 820 and 1440 px, calm motion, no JavaScript (2026-12-23; paper: see "Small things")
- [ ] A real iPhone and a real Android phone, the older the better. (Safari's engine and Firefox were tested on this Mac on 2026-12-22; Safari here is 18.1, from October 2024, so the newest one is still to be seen)
- [ ] Larger text on a phone: when a reader sets it to 125 % or more (on a 320 px screen from 18 px, 112 %), some long words in titles ("extravagant", "December", "International") are wider than the screen, and the page can be pushed sideways: Sister Churches by 34 px at 18 px on a 320 px screen, the Calendar by 48 px at 24 px on a 390 px one. There the line runs over words too: those long ones, others in large type on About ("great", "life."), dates of the Calendar, and the end of the words under the photograph on About. At the usual text size it touches none. With text at 24 px in a small laptop window the photograph on Sister Churches is taller than the window (`max-height: 90svh` would cure it, but the line hangs on its height)
- [ ] Small things the last check found (2026-12-22), none of them new: on paper "Praise & Worship" at the top of Home is almost invisible (the print rules in `base.css` darken `.logo`, not `.lettering`); without JavaScript the bar has light letters on light ground further down a page (`SiteNav.vue`); a link clicked while the page is being painted over leaves the focus on `body`; switching motion off in the middle of the five truths on About loses the reader's place; on an extra-wide screen (3440 px) the line crosses "Watch on Facebook" at the top of Home and touches the large clock on Plan Your Visit; on the smallest phones (320 px) the heading "September 2027" makes the Calendar 2 px too wide, and "nondenominational" on About is broken without a hyphen; in the list of chapters on Home "Come as you are. We have saved you a seat." breaks after "We" on laptops and on phones
- [ ] Small things from the checks of the new line and the new backdrop (2026-12-23), most of them older: "Next" above the title of the next chapter is a little pale (contrast 3.7 to 3.9 at some sizes, should be 4.5; a bolder weight would do), and so are the hours on Sister Churches that are not chosen (2.8 to 3.0, should be 3) and the red entries in the month of the Calendar on a 360 px phone (4.3); "Your First Sunday" on Plan Your Visit and the sentence under it are pale while they pass the sunrise in the lowest quarter of the screen (2.3 to 3.0; 2.1 to 2.8 before the new backdrop): a bank of night behind them would do, as behind the truths on About Us; on a tablet held upright, and in narrow windows that are wide for their height, Home's address stands before the highest towers (readable, a little busy); on Watch & Listen the button covers downtown on phones, so that the tower stands there alone; the name of a special service with more than about 30 letters may need a third line; while a service is on, "gathering right now" moves Home's button down by 27 px on small phones; if a Sunday is called off and a special service is held on that very Sunday, "No service this Sunday" still stands before it; in the Calendar's "Upcoming" list the line stays a straight thread between date and event for four or five screens on a phone, because there is no room beside it; in a browser from before 2022 (one that does not know `svh`) Home's first screen falls apart; whoever reloads a page in the middle, or leaves for another website in the same tab and comes back in Safari, stands at its top again, not where they were (`placePage` in `usePageTurn.ts` takes the saved place only on the way from one of our pages to another; `pageshow` with `persisted`); on a phone held sideways the amber "Next service" on the Calendar is pale while it passes the sunrise (3.3, should be 4.5; 1.9 to 2.1 before the new backdrop); on a computer without a graphics chip the land adds about a second of work when a page opens and a fifth to a third more painting, though not one frame fewer while scrolling: it could be left out where the sky stands still anyway
- [ ] Lighthouse: Performance ≥ 95, Accessibility 100, Best Practices 100, SEO 100
- [x] Into `develop`
- [ ] **Greg looks at the preview**, on the phone too, and decides whether it goes live
- [ ] Release: PR `develop` → `main` with Greg's OK, smoke test

## The Desk and the blog ([DESK.md](DESK.md), [ADR 0008](decisions/0008-the-desk.md))

A second small website where the people Greg chooses sign in with Google, change the words, keep the
calendar and write blog posts. Asked for by Greg on 2026-12-21.

- [x] Every word and fact in data files (`src/content/data/`), checked by one rulebook (`src/content/schema.ts`)
- [x] Blog: list, post page, photographs, share details; it stays out of the menu until there is a post
- [x] Cancelled services and events: crossed out with the word "Cancelled", and the next service skips them
- [x] The Desk itself: sign-in, allow-list, editing, review, publish, undo (`desk/`), with a trial mode on this computer
- [x] Two rounds of review (security, staff use, the website itself) and the findings fixed
- [ ] **Greg tries it** on this computer: `npm run desk` (DESK.md, "Trying it on this computer")
- [x] First Light is live on `main` (the Desk changes files that exist only there)
- [ ] **Greg makes** the Google sign-in, the GitHub key and the second Vercel project (DESK.md, steps 2 to 5)
- [ ] Trial on the branch `desk-trial` with the real Google and GitHub, then on `main` (DESK.md, step 6)
- [ ] From then on: bring `main` into `develop` before new work, because the staff's words arrive on `main`

## Copy to confirm (Greg / pastor)

Greg answered all 21 questions on 2026-12-24, so `src/content/data/to-confirm.json` is empty. New ones go there: `npm run check:dist`
lists them, and the Desk shows them on its first screen with "Yes, this is right" and "Change it".

- [x] **Events**: there is no prayer night, community meal, Watch Night or midweek Bible study; they are off the calendar. The Christmas Eve service is at 5pm and on Facebook Live as well; what it will look like, and when it ends, is left open on purpose
- [x] **Plan Your Visit**: people come early and there is food (coffee is not mentioned, on purpose); worship, a message, a little more worship; a band and choir; no offering during the service, but a giving box in the building; children stay in the service, there is no separate room for them; no sign-up; the pastor prays with anyone who asks
- [x] **Watch & Listen**: the whole service is streamed, and recordings stay on Facebook. The site does not invite comments or messages there: whoever would like prayer asks the pastor
- [ ] **Accessibility note**: off Plan Your Visit until Greg has tried the entrance without steps. Then add `accessibility` to `visit.json` and the note is back; ask about restrooms and parking at the same time
- [ ] **Recent messages**: the four examples are gone, and the page leads to the videos on Facebook. Real titles, dates, speakers and video links are welcome
- [ ] **How to reach the pastor**: the site names no phone number and no e-mail address. Greg decides (see "Prayer / contact form" below)
- [ ] **Google listing for The Way**: Google Maps does not know the church (looked up on 2026-12-22), so "Get Directions" opens the bare address, and its pin stands on the building next door, where 1a Iglesia Apostolica de la Fe en Cristo Jesus meets. Greg's rule: the link leads to the business or stays as it is, never to a bare pin. So the church makes a free Google Business Profile, sets the pin on the main building, and then `address.mapsUrl` in `church.json` becomes the link of that listing. The sister churches keep theirs

## Carried over from the hand-off

- [ ] **Local pre-push hook** (no paid CI): `.githooks/pre-push` runs `npm run check`; on a push to `main`, open questions in `to-confirm.json` should stop it. The checks themselves are done (`check:dist`). Optional: `npm run audit` with a local Lighthouse
- [ ] **Prayer / contact form (#7)**: Greg chooses. Free with a hosted form service: Web3Forms (250 a month, recommended) or Formspree (50 a month); it emails the pastor, no server of ours. Needs the pastor's email and the service added to the CSP
- [ ] **Online giving (#9)**: Greg chooses. Zeffy (no fees for nonprofits), PayPal charity rate, Zelle, or Stripe payment links; we would only link to the provider. Fees and limits were looked up on 2026-12-02: check again before deciding
- [x] **Git-based CMS (#12)**: this became the Desk, above
- [ ] **Drag to turn (#11)**: Greg liked it, but it was designed for the page curl. Pages now change with a tap, ← → or a swipe; ask Greg whether the brush should also follow the finger

## Backlog / ideas

- Sitemap and `Sitemap:` line in `robots.txt`: possible now that the site has an address ([DOMAIN.md](DOMAIN.md), step 7)
- New app icon: the favicon is still the wooden cross from the old site; the brushed T of the logo would match
- `Church` JSON-LD for service time and address (`Event` JSON-LD is done on /calendar)
- Share image per chapter
- Sermon archive fed from the church's videos (likely needs an agent via `/new-agent`)
- Spanish translation of the Sister Churches page (one congregation worships in Spanish)
- Privacy-friendly analytics (only if Greg wants it)

## Open questions for Greg

1. **A domain of the church's own**: a choice, not a need. The site has a free address, https://thewaypraise.vercel.app
   (Greg, 2026-12-23). The plan for a domain, step by step, with prices and who does what: [DOMAIN.md](DOMAIN.md).
   Greg decides on the name, who owns it and where to buy it.
2. **Contact / prayer form** — do you want one? Which provider, and who receives the messages?
3. **Online giving** — which provider, if any?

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
