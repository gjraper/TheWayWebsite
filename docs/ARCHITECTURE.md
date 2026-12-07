# Architecture — The Way Praise and Worship website

> Source of truth for how the site is built. Every agent reads this before changing code.
> Keep it current: if you change structure, routing, build or deploy, update this file in the same commit.

## 1. Stack

| Concern | Choice | Why |
|---|---|---|
| UI framework | **Vue 3.5** (`<script setup lang="ts">`, Composition API) | Modern, small, user-requested |
| Build | **Vite 8** | Fast dev server, optimised production bundles |
| Rendering | **vite-ssg** (static-site generation) | Every route is pre-rendered to real HTML → fast first paint, SEO, works without JS, ideal for Vercel static hosting |
| Routing | **vue-router 5** (file list in `src/router/routes.ts`) | Explicit, ordered routes — order = "page order" of the book |
| Head / SEO | **@unhead/vue 3** (`useHead`) via `usePageMeta()` | Per-page title, description, canonical, Open Graph |
| Language | **TypeScript 6**, `vue-tsc` for type-checking | Safety for agents editing the code |
| Styling | **Plain CSS with design tokens** (`src/assets/styles/*.css`) + scoped `<style>` in SFCs | Matches the original requirement ("vanilla CSS with a structured design system"); no utility framework |
| Fonts | **@fontsource-variable** (EB Garamond, Cormorant Garamond, Inter) — self-hosted woff2 | No third-party font CDN, no layout shift, privacy |
| Icons | Inline SVG components (`src/components/icons/`) | Font Awesome CDN removed (was ~80 KB of CSS + webfont) |
| Images | `scripts/optimize-images.mjs` (sharp) → responsive AVIF/WebP/JPEG in `public/images` | Professional web delivery |
| Scroll motion | **anime.js 4** (`animejs`), subpath imports, in a lazy chunk (`src/motion/`) | Four scroll/interaction effects as progressive enhancement; never in the shared bundle, never fetched under reduced motion (§4a) |
| Tests | **Vitest** + **@vue/test-utils** + happy-dom (unit); visual smoke via Playwright run by the `qa-verifier` agent (not a dependency) | |
| Hosting | **Vercel** — `npm run build` → `dist/` | Same host as before |

## 2. Directory map

```
.
├── CLAUDE.md                 # Entry point for Claude: you are the orchestrator; read docs first
├── .claude/
│   ├── agents/               # Specialist sub-agents (see docs/AGENTS.md)
│   └── commands/             # Slash commands (/verify, /new-page, /content, /ship, /new-agent, /status)
├── docs/
│   ├── ARCHITECTURE.md       # ← this file
│   ├── DESIGN.md             # "Book of The Way" design language + page-turn spec
│   ├── CONTENT.md            # Where every piece of copy lives & how to edit it
│   ├── AGENTS.md             # The agent factory: roster, routing, hand-off contracts
│   ├── PLAN.md               # The redesign plan & status log
│   └── decisions/            # ADRs (architecture decision records)
├── assets-src/images/        # High-res ORIGINAL images (input to the image pipeline)
├── public/                   # Served as-is (generated images, favicons, robots, manifest)
├── scripts/                  # optimize-images.mjs (image pipeline), postbuild.mjs, check-dist.mjs (post-build checks), serve-csp.mjs (local server with vercel.json headers), lib/
├── src/
│   ├── main.ts               # ViteSSG entry (+ idle prefetch of lazy pages)
│   ├── App.vue               # Desk + Book shell, page-turn host, ribbon nav
│   ├── router/routes.ts      # Ordered "chapters" — order drives turn direction & prev/next; CalendarPage is the one lazy route
│   ├── content/              # ALL copy & facts (site.ts, chapters.ts, events.ts, pages/*.ts) — no copy in components
│   ├── lib/calendar.ts       # Pure calendar engine: occurrences(), upcoming(), monthGrid(), formatting, publishedEvents(), chicagoDateTime(), icsPath(), toICS() (relative imports only)
│   ├── lib/dates.ts          # Small date basics (parseDate, makeDate, daysInMonth, formatDate with cached Intl formatters) — re-exported by calendar.ts; the only lib code in the shared bundle
│   ├── motion/               # Lazy anime.js motion layer: install.ts (tiny gate, shared bundle), index.ts (scan on load / page-settled), quiet.ts ("quiet moment" scheduler), scan.ts, effects.ts, sequence.ts (shared clock), timing.ts (all constants + pure helpers) — see §4a
│   ├── composables/          # pageCurl (curl engine), usePageTurn (router wiring + onPageLeave/onPageSettled hooks), usePageMeta (head/SEO), useBookNavigation (← → keys, swipe)
│   ├── components/           # Building blocks (RunningHead, ChapterOpening, Verse, RedLetter, Plate, CrossRef, RibbonNav, TurnCorners, Colophon, BookCover, FacebookEmbed (click-to-load facade), MonthGrid (calendar table), ...)
│   │   └── icons/
│   ├── pages/                # One SFC per route (HomePage, VisitPage, AboutPage, CalendarPage, WatchPage, SisterChurchesPage, NotFoundPage)
│   └── assets/styles/        # tokens.css, base.css, typography.css, page-turn.css
├── tests/                    # Vitest unit tests
├── index.html                # HTML shell + inline cover-seen script (runs before paint)
├── vite/calendarPlugin.ts    # Generates /calendar/all.ics + /calendar/<id>.ics from src/content/events.ts
├── vercel.json               # Headers (caching, security), clean URLs
└── vite.config.ts            # Also defines __BUILD_YEAR__ and __BUILD_DATE__ (YYYY-MM-DD, America/Chicago)
```

## 3. Data flow

- **Content is data.** Pages import typed objects from `src/content/`. To change a service time, address, or paragraph, agents edit `src/content/*`, never the component markup. See `docs/CONTENT.md`.
- **Chapters** (`src/content/chapters.ts`) define the reading order: `id`, `path`, `numeral`, `title`, `runningTitle`, `description` (SEO), `epigraph?`. `routes.ts` builds the route list from `chapters` (each chapter `id` is mapped to its page component there), so nav, prev/next links and turn direction always agree. Adding a page = chapter entry (extend the `Chapter['id']` union) + `src/pages/<Name>Page.vue` + one line in `routes.ts`.
- **Calendar**: `src/content/events.ts` (`ChurchEvent[]`) → `src/lib/calendar.ts` expands repeats (weekly; monthly nth/last weekday; `until`, `exceptions`) on plain `YYYY-MM-DD` dates, timezone-independent. The page renders the build month on the server (`__BUILD_DATE__`; the client hydrates from the same constant) and switches to the visitor's date/month in `onMounted` (also where the `webcal://` subscribe link is added); it never calls `new Date()` during setup/render. Its `Event` JSON-LD (≤ 10 upcoming occurrences, `-06:00`/`-05:00` offsets) is computed from the build date via `useHead`. `vite/calendarPlugin.ts` serialises the same events to iCalendar: `/calendar/all.ics` (subscribable feed) and `/calendar/<id>.ics` per event — served by dev middleware (editing `events.ts` restarts the dev server, since the config imports it) and emitted into `dist/calendar/` by the client build only. Event `id`s are permanent (file name + UID). **Draft events** (`draft: true` = unconfirmed) are shown on the page — in the grid and the Upcoming list, with the muted `calendarPage.upcoming.draftLabel` ("To be confirmed") instead of an "Add to calendar" link — but `publishedEvents()` keeps them out of the `.ics` files (no `<id>.ics`, not in `all.ics`) and the JSON-LD, so subscribers and search engines only ever see confirmed events. Anything `vite.config.ts` imports (`src/lib/calendar.ts`, `src/content/{events,site,chapters}.ts`) must use relative imports.
- **Images** are referenced by *name* from content files (`plate.image`, with required `plate.alt`). `ResponsiveImage` reads `src/content/images.generated.json` to build `<picture>` with AVIF → WebP → JPEG `srcset`s and an inline blurred placeholder.

## 4. Page turning (summary — full spec in DESIGN.md §4)

- A custom **page-curl engine** (`src/composables/pageCurl.ts`), wired to vue-router in `usePageTurn.ts`. No View Transitions dependency, so it behaves the same in every modern browser.
- The visible page is frozen as a clone; only the rolling edge is sliced into ~12 thin 3-D slices on a moving cylinder, while the flat part is one copy behind a sliding mask and the turned-over part is one paper sheet. Everything runs on pre-computed Web Animations tracks (transform + opacity only), so the turn is compositor-driven at 60 fps.
- Direction from chapter order: forward → current page curls away; back → previous page curls in from the left; 404/reduced motion → short cross-fade.
- Geometry (`curlPose`, `easeTurn`, `cssTimeMs`) is pure and unit-tested in `tests/pageCurl.test.ts`.
- Each turn lays out ~7 copies of the visible page, so `cloneVisible()` prunes what's off screen: blocks become same-height spacers, and **table rows** are pruned separately (rows below the screen are dropped; rows above keep their emptied cells at their measured height, because a `<div>` inside a table would break it). Keep pages' above-the-fold DOM lean — it is multiplied ×7 at the start of every turn (budget: `curl:prepare` → `curl:start` ≤ 50 ms, ≤ 150 ms at ×4 CPU throttle).

## 4a. Scroll motion (anime.js) — summary; design spec in DESIGN.md

- **What:** four effects — the order of service unfolds (Visit timeline), red letters are written in (Five Truths, `RedLetter`), red-letter days ripple (Calendar month change), fleurons bloom (every `.fleuron`). Targets are marked with `data-motion` / `data-motion-part` attributes; components never import anything from `src/motion/`.
- **Loading:** `main.ts` calls `installMotion()` (`src/motion/install.ts`, the only part in the shared bundle, ≈ 0.45 KB gzip). If the reader prefers reduced motion it returns and the chunk is **never fetched**; otherwise it `import()`s `src/motion/index.ts` on idle, and only once the page has been still for 700 ms. All anime.js imports live in that chunk and use subpaths (`animejs/animation`, `/timeline`, `/utils`, `/events`, `/text`, `/easings/spring`). If the chunk fails to load, pages stay exactly as pre-rendered.
- **No flashes:** an effect may only *arm* (hide/pose) an element that is entirely below the viewport **and** below the deepest point the reader has scrolled to (`quiet.ts` `depthSeen`); it then plays once on scroll-in. Anything already passed is never armed. The one exception is the Calendar ripple, which answers the reader's own click and sets its start state in a `MutationObserver` callback (before paint).
- **Nothing happens while scrolling.** Fetch, scan, arming and tidy-up all run in *quiet moments* (`quiet.ts`: an idle callback, no scroll or touch / wheel / pointer-down / key input for 700 ms — so a short pause mid-scroll starts nothing —, no animation playing, ≥ 8 ms idle time left; `setTimeout` fallback where `requestIdleCallback` is missing). First-use costs (word segmenter, first `splitText`, first timeline and tweens, the spring solve) are paid in five tiny warm-up jobs. Elements are then armed one at a time, in page order, and **stepwise — one small step per quiet moment** (split the sentence; build the paused animation; last of all hide it, add an inline `will-change: transform, opacity` so the layer exists before it moves, and attach the scroll trigger). If the reader reaches an element between steps, the steps so far are undone and it is left as rendered. An armed scroll trigger never carries a transform itself (anime measures it with `getBoundingClientRect`; a posed box would fire early) — the fleuron waits by opacity alone. Entering the screen only calls `play()`, so scrolling never drops a frame (§6). **An element the reader reaches before it was armed simply shows as rendered, with no effect** — a visitor who scrolls straight away gets the page without motion. After an animation, its inline styles and the `will-change` hint are removed in the next quiet moment.
- **Lists:** Timeline steps and Truths each trigger themselves (lists can be taller than a phone screen); `sequence.ts` keeps items that are on screen together one after another, but squeezes the queue so nothing in view waits more than `SEQUENCE_MAX_WAIT` (400 ms).
- **Printing:** on `beforeprint` / the `print` media query everything is undone exactly as on page-leave, so armed content always prints; `rescan()` arms nothing while the `print` media query matches.
- **Page turns:** `usePageTurn.ts` exposes `onPageLeave(cb)` (just before the page is frozen for a turn), `onPageSettled(cb)` (turn finished, or no turn) and `isPageTurning()`. The motion layer undoes everything on leave (animations, scroll observers, split text, inline styles — so the curl engine always clones the page exactly as Vue rendered it) and rescans on settled. Nothing runs during a turn; `pageCurl.ts` knows nothing about it.
- **Only `transform`/`opacity`** are animated. Rules that "draw" are pseudo-elements scaled through CSS variables set only by the motion layer (`--tl-rule`, `--tl-dot` on the timeline, `--rl-bar` on `RedLetter`; all default to 1).
- **Text:** word-by-word effects use anime's `splitText` (`accessible: true`: words are `aria-hidden`, a visually hidden full sentence remains) and put Vue's original text nodes back when done — copy is never altered. Armed sentences are already split in the DOM while they wait below the fold.
- **Preview with Reduce Motion on (dev server only):** open any URL with `?motion=on`; lasts until the tab is reloaded without it. Compiled out of production builds. Page turns still follow the OS setting.
- **anime.js is pinned to v4** (the vendored agent skill in `.agents/skills/animejs` documents v4; v5 exists). Known 4.5 gotchas: use `spring()` not the deprecated `createSpring()`; `splitText().revert()` rebuilds nodes via `innerHTML`; `Timeline.revert()` is unreliable — `scan.ts` does its own undo.

## 5. Build & deploy

| Command | What it does |
|---|---|
| `npm run dev` | Vite dev server (http://localhost:5173) |
| `npm run build` | `vue-tsc --noEmit && vite-ssg build` → `dist/` with one pre-rendered HTML file per route, hashed & minified JS/CSS, critical CSS inlined; then `postbuild.mjs` and `check-dist.mjs` — so a CSP hash mismatch also fails the Vercel build instead of deploying a page whose inline script is blocked |
| `npm run preview` | Serve `dist/` locally on http://localhost:4173 |
| `npm run typecheck` | `vue-tsc --noEmit` |
| `npm run test` | Vitest unit tests |
| `npm run images` | Regenerate `public/images` from `assets-src/images` (run after adding/replacing any photo) |
| `npm run check` | typecheck + tests + build + `check:dist` (what `/verify` runs) |
| `npm run check:dist` | `scripts/check-dist.mjs` — post-build checks on `dist/*.html` (see "Content-Security-Policy" below) |
| `npm run preview:csp` | Build, then serve `dist/` on http://localhost:4180 with **every header from `vercel.json`** (CSP included), `cleanUrls` and `404.html` → use it to test the security policy locally |

**Vercel**: framework preset "Vite", build `npm run build`, output `dist`. `vercel.json` sets `cleanUrls`, immutable caching for `/assets/*` (Vite-hashed) and `/images/scenes/*` (content-hashed by the image pipeline), 7-day caching for logo/icons, `text/calendar` for `*.ics` (the `/(.*).ics` rule also matches the generated `/calendar/*.ics`), and security headers (CSP, `X-Frame-Options: SAMEORIGIN`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, HSTS) on `/(.*)`. `scripts/postbuild.mjs` removes `dist/.vite` so build manifests are never deployed. Set the production origin in `site.url` (or `VITE_SITE_URL` on Vercel) to emit canonical + Open Graph URLs. Node ≥ 22.

### Content-Security-Policy

Set in `vercel.json` on the `/(.*)` rule:

```
default-src 'self'; script-src 'self' 'sha256-…'; style-src 'self' 'unsafe-inline'; img-src 'self' data:;
font-src 'self'; connect-src 'self'; frame-src https://www.facebook.com; form-action 'self';
base-uri 'self'; object-src 'none'; frame-ancestors 'self'; upgrade-insecure-requests
```

- **Scripts:** only our own files plus **one hashed inline script** — the `cover-seen` snippet in `index.html`. vite-ssg minifies the HTML, so the hash is of the snippet **as it appears in `dist/*.html`**, not as written in `index.html`. vite-ssg emits no `window.__INITIAL_STATE__` script (we don't use SSR state); JSON-LD (`type="application/ld+json"`, the Calendar's events) is data, not script, and needs no hash.
- **Styles:** `'unsafe-inline'` is required for beasties' inlined critical CSS and Vue `:style` bindings. beasties runs with its default `preload` mode (`<link rel=preload as=style>` in `<head>`, the real stylesheet `<link>` at the end of `<body>`); never use `'swap'`, `'media'`, `'js'` or `'js-lazy'` — they add `onload=` handlers or inline scripts that the CSP blocks.
- **Frames:** only `https://www.facebook.com` (the click-to-load Page Plugin in `FacebookEmbed.vue`; it serves `/plugins/page.php` directly, no redirect to `web.`/`m.facebook.com`). What Facebook loads *inside* its iframe is governed by Facebook's own policy. `frame-ancestors 'self'` matches `X-Frame-Options: SAMEORIGIN`.
- **No third-party connections:** fonts, images and the lazy Calendar chunk are all same-origin. `.ics` and `webcal://` links are navigations, not fetches. If a form service is added (#7), add its endpoint to `form-action` / `connect-src`.
- **`npm run check:dist`** (`scripts/check-dist.mjs`, a list of named checks) fails the check if any inline `<script>` in `dist/*.html` (no `src`, not JSON) has a hash missing from the CSP — it prints the `'sha256-…'` to add — and on any `on*=` attribute or `NaN` in the HTML. It warns about hashes in the CSP that no longer match anything.
- **When you change the inline snippet in `index.html`:** run `npm run check`; copy the `'sha256-…'` that `check:dist` prints into `script-src` in `vercel.json`, replacing the old hash (the build never rewrites `vercel.json` — Vercel reads it from the repo); run `npm run check` again, then `npm run preview:csp` and confirm the browser console shows no CSP errors.

## 6. Performance budget (enforced by the `qa-verifier` agent)

- Total JS (gzip) per page ≤ 60 KB; CSS ≤ 25 KB gzip.
- **Lazy-route exception — Calendar.** Every page is statically imported (instant turns) except `CalendarPage`, which is `() => import(...)` in `routes.ts` so its grid/list code and the event data stay out of the shared bundle. `main.ts` prefetches the chunk (JS + CSS) with `requestIdleCallback` (1.5 s `setTimeout` fallback) once the first page is ready, so the turn to the Calendar is still instant; if it isn't fetched yet, vue-router resolves the lazy component *before* `beforeResolve`, so the curl simply starts after the fetch. vite-ssg pre-renders `/calendar` normally and adds a `modulepreload` for the chunk, so direct loads hydrate cleanly. The Calendar page itself is therefore allowed shared bundle + its chunk (≈ 5 KB gzip JS + ≈ 1.4 KB CSS) over the 60 KB line. Pages in the shared bundle that only print a date (Watch & Listen) import `formatDate` from `src/lib/dates.ts`, **never** from `src/lib/calendar.ts` — importing the engine from an eager page would pull all of it into the shared bundle (it cost ≈ 1 KB gzip). The Calendar chunk builds its `Intl` formatters when it is loaded (`warmFormatters()`, i.e. during the idle prefetch), because constructing one costs tens of ms on a throttled CPU — never let that land inside a page turn.
- **Lazy-chunk exception — motion.** `motion-*.js` (anime.js + the effects, ≈ 25 KB gzip) is fetched in a quiet moment after the page is interactive, is not `modulepreload`ed, and is never fetched under `prefers-reduced-motion`; it does not count toward the 60 KB line. Keep anime.js out of the shared bundle and out of the Calendar chunk. The shared `app-*.js` is at ≈ 59.6 KB gzip — about 0.4 KB of headroom, so the next addition to it needs a trim first.
- Photos: AVIF (+ WebP only when smaller than JPEG) + JPEG at 640/960/1280/1600 px, never upscaled, file names carry a content hash. Budget: **640-px AVIF ≤ 80 KB; largest AVIF ≤ 200 KB** per photo.
- All photos: `width`/`height` (or aspect-ratio) set, `loading="lazy"` except the first plate on Home (`fetchpriority="high"`).
- **Scrolling must hold 60 fps on low-end hardware** (measured: rAF frame times while scrolling /about with Chrome CPU throttling ×4 desktop / ×6 mobile → median 16.7 ms, zero frames > 33 ms). Rules that keep it that way:
  - Never `background-attachment: fixed`; fixed backdrops go on a `position: fixed` layer (`body::before`) with `transform: translateZ(0)`.
  - Never live SVG filters (`feTurbulence`) or `filter:` on large/scrolling elements; textures are pre-rendered tiles in `public/images/textures` (generated by `npm run images`).
  - No `backdrop-filter`, `mix-blend-mode` or animated `box-shadow` on anything that scrolls; animate only `transform`/`opacity`.
- Lighthouse targets: Performance ≥ 95, Accessibility 100, Best Practices 100, SEO 100.

## 7. Conventions

- Components: PascalCase SFCs, `<script setup lang="ts">`, props typed with `defineProps<{...}>()`.
- Pages are imported statically in `routes.ts`; lazy-load a page only to stay inside the §6 JS budget, and then add it to `lazyPages` there so it is prefetched on idle (currently only the Calendar).
- No copy in components; no colours/sizes outside `tokens.css` (use `var(--token)`).
- Every interactive element is keyboard-reachable with a visible focus style.
- External links: `rel="noopener"` + `target="_blank"` via the `ExternalLink` component.
- Commits: conventional style (`feat:`, `fix:`, `content:`, `docs:`, `chore:`).
