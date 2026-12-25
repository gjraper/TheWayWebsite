# Architecture — The Way Praise and Worship website

> Source of truth for how the site is built. Every agent reads this before changing code.
> Keep it current: if you change structure, routing, build or deploy, update this file in the same commit.
> How it looks and moves is in [DESIGN.md](DESIGN.md); why it changed is in [ADR 0007](decisions/0007-first-light.md), how it was made light enough for old machines in [ADR 0009](decisions/0009-light-on-old-machines.md), where the land under the sky comes from in [ADR 0010](decisions/0010-north-austin-backdrop.md).

## 1. Stack

| Concern | Choice | Why |
|---|---|---|
| UI framework | **Vue 3.5** (`<script setup lang="ts">`, Composition API) | Modern, small, user-requested |
| Build | **Vite 8** | Fast dev server, optimised production bundles |
| Rendering | **vite-ssg** (static-site generation) | Every route is pre-rendered to real HTML: fast first paint, SEO, works without JavaScript, ideal for Vercel static hosting |
| Routing | **vue-router 5** (`src/router/routes.ts`) | Explicit, ordered routes: the order is the reading order |
| Head / SEO | **@unhead/vue 3** (`useHead`) via `usePageMeta()` | Per-page title, description, canonical, Open Graph |
| Language | **TypeScript 6**, `vue-tsc` for type-checking | Safety for agents editing the code |
| Styling | **Plain CSS with design tokens** (`src/assets/styles/*.css`) + scoped `<style>` in SFCs | No utility framework |
| Fonts | **@fontsource-variable** (Commissioner with its flare axis, Newsreader), self-hosted, latin subset | No third-party font CDN, no layout shift, privacy |
| Motion | **Hand-written, no library** (`src/light/`): WebGL sky and land, 2D-canvas line, painted page turn, all loaded after the page | ~18 KB instead of 40–170 KB; the page never waits for it (§4) |
| Icons | Inline SVG components (`src/components/icons/`) | |
| Images | `scripts/optimize-images.mjs` (sharp) → responsive AVIF/WebP/JPEG; `scripts/brush-art.mjs` paints the brush textures | Professional web delivery |
| Blog text | **markdown-it** (build time only, HTML off) in `src/lib/postHtml.ts` | Never in the site's JavaScript; the Desk's preview uses the same function |
| Tests | **Vitest** + **@vue/test-utils** + happy-dom; screenshots by the `qa-verifier` agent (not a dependency) | |

## 2. Directory map

```
.
├── CLAUDE.md                 # Entry point for Claude: you are the orchestrator; read docs first
├── .claude/                  # agents/ (specialists, see docs/AGENTS.md), commands/ (slash commands), launch.json (dev server)
├── docs/                     # ARCHITECTURE (this file), DESIGN, CONTENT, AGENTS, PLAN, DESK, DOMAIN, FOUND (search engines), decisions/ (ADRs)
├── assets-src/images/        # ORIGINALS: scenes/ (photos), logo/ (TheWayLogo.jpg and the traced the-way.svg), icon/
├── public/                   # Served as-is: images/{scenes,logo,art,icons}, favicon, robots, manifest, and a text file with 32 letters and digits for a name (`npm run tell-search`, §5)
├── scripts/                  # optimize-images, brush-art, postbuild, check-dist (checks on dist/), serve-csp, tell-search-engines, lib/
├── index.html                # HTML shell + inline script that sets data-motion before first paint
├── vite/                     # calendarPlugin (/calendar/*.ics), blogPlugin (posts, /blog/feed.xml), checkWords (the rulebook, before every build)
├── vite.config.ts            # Also defines __BUILD_YEAR__, __BUILD_DATE__ (YYYY-MM-DD, America/Chicago), __PAGES__, __BLOG__, __SUNDAYS_OFF__ and __SPECIAL_SERVICES__
├── vercel.json               # Headers (caching, security), clean URLs
├── tests/                    # Vitest
├── desk/                     # The Desk: the staff's editing app, its own package and Vercel project (docs/DESK.md, ADR 0008)
└── src/
    ├── main.ts               # ViteSSG entry; after hydration: page turn, idle prefetch of lazy pages, import('./light'), on a phone './light/room' with it
    ├── App.vue               # Shell: sky and land canvas, SiteNav, #way (<main> + SiteFooter: the line's canvas host), page-turn canvas and title
    ├── router/routes.ts      # Ordered chapters → pages; all but Home and the 404 are lazy
    ├── content/              # ALL copy & facts: data/*.json (editable words), blog/*.json (posts), schema.ts (the rulebook),
    │                         #   and typed fronts: site, chapters, ui, events, sermons, sisterChurches, blog, pages/*
    ├── light/                # Everything that moves (§4): index (loop), sky + pace, land, line + pen + shapes, reveal, room (phones), wipe, gl
    ├── composables/          # usePageTurn, motionPref, useNextService (the next service, now), useChapterKeys (← → and swipe), usePageMeta (head/SEO)
    ├── lib/                  # Pure code: calendar (engine + .ics), dates (small, shared), nextService (countdown to the next service), serviceWords (phrases about the time), postHtml (blog text → HTML), searchData (what search engines read about the church)
    ├── components/           # ChapterOpening, NextChapter, JoinUs, SplitText, ResponsiveImage, TheLogo, SiteNav, SiteFooter, …
    ├── pages/                # One SFC per route: Home, Visit, About, Calendar, Watch, SisterChurches, Blog, BlogPost, NotFound
    └── assets/styles/        # fonts, tokens, base, typography
```

## 3. Data flow

- **Content is data.** The words people may edit are in `src/content/data/<id>.json`, exactly in the shape `src/content/schema.ts` defines; the Desk writes the same files ([ADR 0008](decisions/0008-the-desk.md)). `src/content/*.ts` and `pages/*.ts` are thin typed fronts: they fill in the `{tokens}` (`fill.ts`), add labels, links and photographs, and are what components import. See [CONTENT.md](CONTENT.md).
- **An edit must never break the build unless it breaks the rulebook.** So the fronts *state* the type they expect (`fill<HomeWords>(data)`) instead of taking it from the file, tests do not depend on today's words, and `vite/checkWords.ts` checks every file before each build. `schema.ts` is only imported by the build, the tests and the Desk; the site imports its **types** only.
- **Facts are derived.** `serviceWords(start, end)` makes every phrase about the time ("Sundays at 9am", "half past ten in the morning", "This evening at 6pm") from `church.json`.
- **Chapters** (`src/content/chapters.ts`) define the reading order: `id`, `path`, `numeral`, `title`, `runningTitle`, `searchTitle?` and `description` (what Google shows), `epigraph?`. Title, line and description come from the `page` group of each data file; `vite.config.ts` picks only those out (`__PAGES__`), because a JSON file imported by both the menu and a page would land whole in the shared JavaScript. `routes.ts` builds the routes from it, so navigation, `NextChapter` and the direction of the page turn always agree. Adding a page = chapter entry (extend the `Chapter['id']` union) + `src/pages/<Name>Page.vue` + one line in `routes.ts`.
- **The clock.** The server never prints a time that depends on now. `ServiceTime` renders "Sundays at 9am" and fills in "In 6 days: Sunday, December 27" in `onMounted`, from the pure `nextService(now, sundaysOff, specials)`, which always reckons in Austin time. It skips a called-off Sunday and returns it as `off`, so that `ServiceTime` and `CalendarNext` say "No service this Sunday, …" first, and `JoinUs` says it beside "Join Us This Sunday" (all through `useNextService`). A special service that comes before that Sunday takes its place and is returned as `special` ("Tomorrow at 5pm: Christmas Eve Service"), until its `end` or, without one, for an hour. The lists are `__SUNDAYS_OFF__` and `__SPECIAL_SERVICES__` (`specialServicesFrom` in `calendar.ts` says which events count): `vite.config.ts` picks the coming ones out of `events.json`, which would otherwise land whole in the shared JavaScript.
- **Blog**: `vite/blogPlugin.ts` reads `src/content/blog/*.json` (or `BLOG_DIR`), checks them, leaves out those dated after the build date in Austin, and offers two kinds of virtual module: `virtual:blog` (facts of every post) and `virtual:blog/<slug>/text` (one post's HTML, a chunk each). Only `src/content/blog.ts` imports them, and only the lazy blog pages import that. `__BLOG__` is false while no post is due: then the chapter, the routes and the pages are compiled away. The route `/blog/:slug` has a guard, `openPost`, that fetches the text before the page is shown and sends an unknown address to the 404; `includedRoutes` pre-renders one page per post. `App.vue` keys `<RouterView>` by path, so post → post is a new page. `/blog/feed.xml` (Atom, newest 20) is written when there is a post; entry ids come from the slug, so they survive a change of domain. In dev, changing a post restarts the server.
- **Calendar**: `src/content/events.ts` (`ChurchEvent[]`, from `data/events.json`) → `src/lib/calendar.ts` expands repeats (weekly; monthly nth/last weekday; `until`, `exceptions`) on plain `YYYY-MM-DD` dates, timezone-independent. **Called-off dates** (in `exceptions`, or the whole event `cancelled`) come back in their place with `cancelled: true`: the page crosses them out and says "Cancelled", and nothing may present one as taking place. The page renders the build month on the server (`__BUILD_DATE__`; the client hydrates from the same constant) and switches to today's date and month in Austin in `onMounted` (also where the `webcal://` subscribe link is added); it never calls `new Date()` during setup/render. `vite/calendarPlugin.ts` serialises the same events to iCalendar: `/calendar/all.ics` (subscribable feed) and `/calendar/<id>.ics` per event — served by dev middleware (editing the events restarts the dev server, since the config imports them) and emitted into `dist/calendar/` by the client build only. Event `id`s are permanent (file name + UID). In these files an exception is an `EXDATE`; a cancelled event stays, with `STATUS:CANCELLED`, "Cancelled: " before its name (some calendar apps ignore the status) and `SEQUENCE:1`, so that a calendar that already has the event (no `SEQUENCE` means 0) takes the newer version. **Draft events** (`draft: true` = unconfirmed) are shown on the page — in the grid and the Upcoming list, with the muted `calendarPage.upcoming.draftLabel` ("To be confirmed") instead of an "Add to calendar" link — but `publishedEvents()` keeps them out of the `.ics` files (no `<id>.ics`, not in `all.ics`), so subscribers only ever see confirmed events. Anything `vite.config.ts` imports (§7) must use relative imports.
- **For search engines**, made from the same facts, so that nothing has to be kept in step by hand: `usePageMeta()` gives every page its title, description and
  own address (canonical). `postbuild.mjs` reads those addresses from the finished pages and lists them in `sitemap.xml` (a page that says `noindex`, the 404, is left
  out); `check-dist.mjs` fails if the list and the pages disagree. schema.org data (JSON-LD): the website and the church on Home (`src/lib/searchData.ts`). None on the
  Calendar: Google takes the data of an event only from [a page about that one event](https://developers.google.com/search/docs/appearance/structured-data/event), and a list of them can cost the site a penalty. Call `useSearchData()` only inside `if (import.meta.env.SSR)`: then the data is in the finished page and not in
  the scripts. Only confirmed facts go in: no telephone number, no map pin, nothing that nobody has told us; and no opening hours, which would say that the church is closed at all other times.
- **The Desk** (`desk/`) edits those same files. Its screens (Vue) build their forms from `schema.ts`; its server, one Vercel function, checks every value with `schema.ts` and makes one commit through GitHub's API, which starts a build of this site. It shares `src/content/schema.ts`, `src/lib/{calendar,dates,serviceWords,postHtml}.ts`, and the font and token styles, so a change there is a change to both: run `npm run desk:test` too. Nothing in `src/` imports from `desk/`. `npm run desk` runs it on this computer. Setup and daily use: [DESK.md](DESK.md).
- **Images** are referenced by *name* from content files (with required alt text). `ResponsiveImage` reads `src/content/images.generated.json` to build `<picture>` with AVIF → WebP → JPEG `srcset`s and an inline blurred placeholder.

## 4. The light (everything that moves)

Everything is in `src/light/`: a lazy chunk with **one** `requestAnimationFrame` loop, and three small ones: the land under the sky, painted by the same loop; the page turn, which has a loop of its own only while a page turns; and the room beside the words, for the line on phones. `main.ts` imports the light after the first page has hydrated. Pages never import from it: they write attributes (`data-sky`, `data-way`, `data-reveal`, `data-ink`, `data-scrub`, `data-keep`, `data-tone`; meanings in DESIGN.md §4). If it never arrives, the page is simply the page: nothing waits for it and nothing is hidden for it.

| File | Does | Notes |
|---|---|---|
| `index.ts` | Measures the page, runs the loop, wires the page-turn hooks | Re-measures on resize, when `#way` (main and footer) changes size, when fonts load and, in narrow windows, when words change. The loop sleeps when the sky is off screen and nothing is being drawn, and in hidden tabs |
| `sky.ts` | The WebGL sky behind the site; `day` 0 → 1. One shader paints the noise for its clouds into a picture, once; the other paints the sky | See "The sky" below. No WebGL, or a lost context: the CSS gradient in `base.css` stands in |
| `land.ts` | The land under the sky: North Austin, looking south. Painted once, then only coloured for the hour | A chunk of its own, fetched together with the page turn. See "The land" below. Until it is there, or if it never comes, the sky ends at a plain |
| `pace.ts` | How finely, and how often, the sky is painted on this machine | Pure; hears only how long frames take and what a paint costs the graphics chip. See "Old machines" below |
| `line.ts` | Samples a curve through the `data-way` points and paints bristles on short *sheets* | See "The line" below. `samplePath`, `cutSheets` and `pixelEdge` are pure and tested. The last waypoint (`pen`, in `SiteFooter`) ends the line inside the T of the logo; the line then sets `data-pen="written"` on `[data-way-logo]` and CSS writes the lettering. Scrolling back up unwrites it. When the reader comes back to the middle of a page, the line is already drawn that far. Without this chunk the logo stands finished |
| `room.ts` | On a phone: how far the words reach at every height, and how the line leans into the room beside them | A chunk of its own, which only narrow screens load (also a window that becomes narrow later). `main.ts` asks for it together with the light: asked for by the light alone, it and the line would come a round trip later, 0.2 to 0.5 s on a mobile network. The first line waits for it, but no longer than 2 s; without it the line keeps to the edge. It looks at every line of text whenever the page is measured (when it opens, once the fonts are there, after a change of size, and when words change by themselves, as "Next service" does when a service begins: `watch`; 6 to 14 ms on a phone six times slower than this Mac), and `measure` lays the line out again when the words have changed, even if no waypoint has moved. It counts everything where it will stand, also what has yet to rise into view: a phone measures again whenever its address bar slides away, and the line must not jump then. So whatever gets a new way of coming in has to be known there (`LOW`, `.w`). `roomFor` and `lean` are pure and tested. DESIGN.md §4, "On a phone" |
| `pen.ts` | Where the pen is: near the lower edge of the screen, at any speed | Pure. `plan` decides once per layout when each bit of the line may be written and when it must be there, `follow` moves the pen. DESIGN.md §4, "Where the pen is" |
| `shapes.ts` | The cross and the notes the line can write, each one stroke of `[x, y, half-width]` in heights of the shape | Pure data and `strokeOf` (which side the line comes from and goes to). `samplePath` puts the stroke in the path; its samples have `firm: 1` and their own width `hw`, and the hand steadies over 150 px on either side. The `duet` has a second pen (`second`), whose samples are sorted into the same path. Tests check the proportions of the cross |
| `reveal.ts` | Arms `data-reveal` elements, lights `data-ink` words, writes `--p` for `data-scrub` | Only elements **below the fold**, or under a covered screen at the top of a new page, are ever armed, so nothing on screen disappears; after Back, what is on the screen and above it just stands there. CSS does the moving |
| `wipe.ts` | The painted page turn, one shader over the page | A chunk of its own, fetched right after the light and compiled when the browser is idle. Until it is there, or if it never comes, pages just change. (A page turned in the moment between arriving and compiled waits for the rest of the compiling.) Cost does not depend on the page. A timer finishes it if frames stop (background tab) |
| `gl.ts` | Full-screen-triangle helper; rebuilds a lost context | |

### The line

- **Sheets.** Every 240 px of the line has a small canvas of its own, just as large as its ink. They lie on the page, so the browser scrolls them for free. A frame adds the new ink to one small picture; a finished sheet is never touched again. (Before, the canvases were as wide as the page and 900 px high, and all of one was copied for every bit of ink: 108 MB on a large screen, now 5.)
- A sheet begins only where a stroke of the brush begins anyway, never while two pens write, and on a place where a canvas pixel, a CSS px and a screen pixel meet (`pixelEdge`): so there is no seam and nothing is resampled.
- What can be seen is always drawn in the same frame. Finished sheets are opened one a frame, one screen ahead, and let go at one and a half.
- The path is columns of numbers (`Float64Array`), not objects: thousands of them held a slow phone up on every page.
- `samplePath` goes through the points in a smooth curve (`curve`; on a phone straight down through those at the edge), then lets the hand tremble (`wander`), and on a phone lean into the room beside the words, last of all: nothing after it may take the line nearer to them. The tremble fades where the way turns, measured over some way to either side (about 110 px on a phone, 280 on a laptop): it would push both arms of a bend inwards and make a point of it.

### The sky

- **Noise is painted once** into a 1024 × 512 picture and looked up from there. Clouds never change, only the place they are read from moves.
- **What depends on the hour alone** (all colours, the sun) is worked out in JavaScript once per paint (`hourOf`), not once per pixel.
- **Below the horizon** (`FAR`) it paints no more than a plain in the colours of the hour, before anything else: there no sky is worked out. The land stands before that plain.
- **The grain of the sun's rays** comes from `grain()`, also in JavaScript: a shader's sine of a big number is another one on every driver.
- **Shaders are compiled while the page goes on.** The canvas is shown (`data-up`) with its first finished picture, and only then does the CSS gradient under it go. A slow driver shows the gradient a little longer, never nothing.
- Clouds drift 15 times a second; while the hour moves the sky is painted in every second frame.
- `hourOf`, `grain` and `pace.ts` are pure and tested.
- **How high it is** says `--sky` in `tokens.css`: as high as the largest window (`100lvh`; `100vh` where a browser does not know that), in narrow windows a little higher if need be (DESIGN.md §4, "The land"). Both canvases and the CSS gradient take their height from it.

### The land

- **Painted once, coloured for every hour.** Two pictures hold facts instead of colours: how much light a place catches, what it is made of, how much air lies before it, where a lamp is and when it goes out. When the hour has moved, those become colours: three look-ups a pixel.
- **A row at a time**, one a frame, from the horizon to the viewer: nothing has to wait for it. It fades in when it is whole. A new size of window is painted behind what is shown, once the window has come to rest.
- Its canvas is the lowest third of the sky, as sharp as the screen (at most two pixels for one), while the sky itself is painted in fewer. `pace.ts` lowers both together.
- **Its hour is the one that is painted on the sky** (`sky.day`), one frame later at most. While a page turns nothing of it is built, not even for a window of another size; it only takes on the hour of the new page.
- **It is never shown without the living sky** (`.has-sky.has-land` in `base.css`): by day it would stand under the night of the gradient. The other way round is fine: a sky without land ends at its plain.
- **Downtown is a list of buildings** (row, left edge, width, height, tone) that `outline()` turns into a picture for the shader. Trees and houses stand where `chance()` puts them: chance comes from JavaScript, so that every machine has the same ones.
- **In a frame it asks the page for nothing**, only in `resize()`: a question about a size makes the browser lay the page out there and then, which cost as much as all the rest of it. With that it scrolls as before there was a land (2026-12-23, old and new in turns, frames a second: phone slowed six times 55 → 55, laptop slowed four times 58 → 58, no graphics chip 59 → 58, page turn 55 → 55, large sharp screen 60 → 60). It takes 12 to 30 MB of graphics memory on a phone, about 40 on a laptop.
- `outline`, `chance` and `landOf` (its colours) are pure and tested. `WITH_CAMPUS = false` gives the land without the tower and West Campus.

### Old machines

The page itself is never made simpler: everyone gets the same line, the same words and the same page turn. Only the sky, which is soft anyway, and the land under it are painted in fewer pixels where the machine needs it.

- `pace.ts` steps down when frames keep coming late *and* the sky is not cheap here (the chip is asked what a paint costs), takes the step back when it did not help, and tries a step up again when all has been well for a while. Busy moments (loading, turning a page) do not count, nor do pauses in which the loop slept.
- **No graphics chip** (`failIfMajorPerformanceCaveat`): the same sky, small, painted only when the hour has moved; its clouds stand still.
- **Layers.** A browser keeps a picture in graphics memory for every layer, and Safari makes far more of them than Chrome. On an iPhone-sized window this page once needed over 1 GB while scrolling. What keeps it small, so please keep it so:
  - `body::before`, `.sky` and `.land` come first in the page with `z-index: 0`, and `#way` after them. A negative `z-index`, or `position: relative` on `#way` or `main`, costs Safari a copy of the whole page each.
  - No `will-change` on things that wait to be revealed. It stands only on small pictures that would otherwise belong to a large one (torn edges, banks of night), and on the truths of About, whose words change while the screen stands still.
  - What is large and `position: sticky` only carries a picture inside it and has none itself, and nothing sticky is inside a grid: Safari paints it anew in every frame otherwise. (Small ones may carry their own words: the clock on Visit, the strip with the address on Sister Churches.)
  - A `.ground` holds nothing but its colour; everything on it stands in `.wrap` or `.over`, or is positioned with a `z-index` itself, like the photographs.
  - Empty marks (`data-way`, `data-sky`) are `visibility: hidden`, and `.way-line` has no `overflow`.

### What only Safari does

- A GLSL global with a starting value (`float left=1.;`) loses it: set it in `main()`.
- `fract(sin(n) * 43758.5453)` differs from driver to driver. Make chance in JavaScript and hand it over as a picture. (The page turn still does it this way: the edge of its strokes may well be different on every machine.)
- It has no `overflow-clip-margin`, so the tails of letters were cut off: `.w` (a `SplitText` word) has a padding of `--tail` above and below, and its margin takes it back. A rule that gives a `.w` a margin there has to count that in (`calc(0.6em - var(--tail))`). Not at the sides: room there would make the page wider.

### The page turn (`src/composables/usePageTurn.ts`)

1. `beforeResolve`: `onPageLeave` hooks run, then the painter **covers** the screen (0.56 s) while the router waits.
2. The router swaps the page and, still under the paint, calls `placePage` (its `scrollBehavior`): a new visit starts at the top or at its `#anchor`; Back and Forward return to where the reader was (vue-router keeps the places). In the same tick we focus `#page-title` (on Back and Forward: the link the reader had left by), and run the `onPageSwapped(covered)` hooks: the light scans the new page.
3. The painter **reveals** (0.76 s), then `onPageSettled` runs.

- Direction (`turnDirection`) comes from the chapter order.
- Calm motion, no WebGL, or a back gesture the system already animates: the page just changes.
- `usePageTurn` knows the painter only as an interface; `src/light/index.ts` fetches the brush (`wipe.ts`) and registers it with `setPainter` once it is there.
- **Only the latest navigation lifts the paint.** Rapid clicks share one cover. A navigation that is cancelled or refused uncovers the old page and brings it back to life (`onPageSwapped` runs for it too). A painter or hook that throws never stops a navigation. All of this is in `tests/pageTurn.test.ts`; keep it that way.
- If a lazy page cannot be fetched (typically: the site was published again since the tab was opened), the browser loads that address the ordinary way.

### Motion preference (`src/composables/motionPref.ts`)

- `<html data-motion="full|calm">`, set before first paint by the inline script in `index.html`: the reader's own choice (`localStorage` `tw-motion`, the switch in the footer and menu; §5, "What a visitor's browser keeps") wins over the system's Reduce Motion setting. No JavaScript: no attribute, nothing moves.
- **Hydration:** the production build takes over the pre-rendered page (`{ hydration: true }` in `main.ts`), so the logo is written once and an open question stays open. The first client render must equal the server's: put times and dates in `onMounted`, use `useId()`, and never leave a lone space as the last thing in an element (the HTML minifier drops it) or before a `<template v-if>` (it moves it), nor let a text begin with a plain one (`ExternalLink.vue` has a no-break space). After a build, no page may say "Hydration completed but contains mismatches" in the browser's console.
- **If the GPU context is lost** (a graphics driver starts anew, a phone takes back the memory of a tab in the background), `gl.ts` rebuilds it; until then `has-sky` comes off `<html>` and the CSS sky takes over, and page turns are plain swaps. The same reset wipes the canvases of the line: as soon as they can be used again (`contextrestored`, which Chrome sends for each of them, or the sky's own `webglcontextrestored`) the next frame writes them once more, as far as the pen had come (`renew()` in `line.ts`).
- All motion CSS is written under `[data-motion='full']`, never under a media query. In code, ask `isCalm()`; to react to the switch, `onMotionChange()`.

## 5. Build & deploy

| Command | What it does |
|---|---|
| `npm run dev` | Vite dev server (http://localhost:5173) |
| `npm run build` | Typecheck, `vite-ssg build` → `dist/` (one pre-rendered HTML file per route, hashed JS/CSS, critical CSS inlined), then `postbuild.mjs` (removes `.vite`, writes `version.json`, `sitemap.xml` and the `Sitemap:` line of `robots.txt`) and `check-dist.mjs`. A failed check also fails the Vercel build |
| `npm run preview` | Serve `dist/` on http://localhost:4173 |
| `npm run typecheck` / `npm run test` | `vue-tsc --noEmit` / Vitest |
| `npm run images` | Regenerate `public/images` from `assets-src/images`: photos, logo SVGs, brush art, icons (run after adding or replacing a photo) |
| `npm run check` | typecheck + tests + build + `check:dist` (what `/verify` runs) |
| `npm run check:dist` | The checks on `dist/` alone (below) |
| `npm run tell-search` | After publishing: tells Bing and the other search engines of [IndexNow](https://www.indexnow.org) which pages the public site has (`scripts/tell-search-engines.mjs`; no account, the text file with 32 letters and digits for a name in `public/` proves that the site is ours). Google does not take part and reads `sitemap.xml` |
| `npm run preview:csp` | Build, then serve `dist/` on http://localhost:4180 with **every header from `vercel.json`** (CSP included), `cleanUrls` and `404.html` |

**`scripts/check-dist.mjs`** fails on: an inline script the CSP would block, `on*=` attributes, `NaN` in the HTML (words that somebody typed may say "NaN"), a chapter, blog post or `404.html` that is not pre-rendered, a `{time}`-like token left unfilled, an `<img>` without `alt`/`width`/`height`, a named image/script/stylesheet that does not exist, or a size over budget (§6). It **lists** every open question in `src/content/data/to-confirm.json` as a warning. Add a check by appending to `CHECKS`; its pure helpers are in `scripts/lib/dist-html.mjs` and tested. They read the pages with a real HTML parser (`parse5`) and judge our own markup, never the words: a post may say `<script>` or `/images/x.jpg` without stopping the website.

**Vercel**: framework preset "Vite", build `npm run build`, output `dist`. `vercel.json` sets `cleanUrls`, immutable caching for `/assets/*` (hashed by Vite) and `/images/scenes/*` (hashed by the image pipeline), 7-day caching for logo, icons, art and blog pictures, `no-store` for `version.json`, `text/calendar` for `*.ics`, and security headers on `/(.*)`: CSP, `X-Frame-Options: SAMEORIGIN`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, HSTS. Its `redirects` lead the older address, `the-way-website.vercel.app`, to the public one ([DOMAIN.md](DOMAIN.md)). `dist/version.json` holds `{ "commit": … }` (`VERCEL_GIT_COMMIT_SHA`, or null elsewhere): the Desk reads it to see that a change is live. A post with a future date appears with the first build on or after its day; the Desk therefore refuses to publish one before its day. Set the production origin in `site.url` (or `VITE_SITE_URL` on Vercel) to emit canonical + Open Graph URLs. Node ≥ 22.

### Content-Security-Policy

Set in `vercel.json` on the `/(.*)` rule:

```
default-src 'self'; script-src 'self' 'sha256-…'; style-src 'self' 'unsafe-inline'; img-src 'self' data:;
font-src 'self'; connect-src 'self'; frame-src https://www.facebook.com; form-action 'self';
base-uri 'self'; object-src 'none'; frame-ancestors 'self'; upgrade-insecure-requests
```

- **Scripts:** only our own files plus **one hashed inline script** — the snippet in `index.html` that decides full or calm motion before first paint. vite-ssg minifies the HTML, so the hash is of the snippet **as it appears in `dist/*.html`**, not as written in `index.html`. vite-ssg emits no `window.__INITIAL_STATE__` script (we don't use SSR state); JSON-LD (`type="application/ld+json"`, the church on Home, and blog posts) is data, not script, and needs no hash.
- **Styles:** `'unsafe-inline'` is required for beasties' inlined critical CSS and Vue `:style` bindings. beasties runs with its default `preload` mode (`<link rel=preload as=style>` in `<head>`, the real stylesheet `<link>` at the end of `<body>`); never use `'swap'`, `'media'`, `'js'` or `'js-lazy'` — they add `onload=` handlers or inline scripts that the CSP blocks.
- **Frames:** only `https://www.facebook.com` (the click-to-load Page Plugin in `FacebookEmbed.vue`; it serves `/plugins/page.php` directly, no redirect to `web.`/`m.facebook.com`). What Facebook loads *inside* its iframe is governed by Facebook's own policy. `frame-ancestors 'self'` matches `X-Frame-Options: SAMEORIGIN`.
- **No third-party connections:** fonts, images and the lazy Calendar chunk are all same-origin. `.ics` and `webcal://` links are navigations, not fetches. If a form service is added (#7), add its endpoint to `form-action` / `connect-src`.
- **`npm run check:dist`** fails if any inline `<script>` in `dist/*.html` (no `src`, not JSON) has a hash missing from the CSP — it prints the `'sha256-…'` to add — and on any `on*=` attribute. It warns about hashes that no longer match anything.
- **When you change the inline snippet in `index.html`:** run `npm run check`; copy the `'sha256-…'` that `check:dist` prints into `script-src` in `vercel.json`, replacing the old hash (the build never rewrites `vercel.json` — Vercel reads it from the repo); run `npm run check` again, then `npm run preview:csp` and confirm the browser console shows no CSP errors.

### What a visitor's browser keeps

Measured on 2026-12-24 in Chrome, every page, on a computer and a phone. The note at the foot of every page (`ui.privacy`) tells visitors the same.

| What | Where | Written by | When | Until |
|---|---|---|---|---|
| `tw-motion`: `full` or `calm` | localStorage | `motionPref.ts` | only when the Motion switch is pressed | the browsing data is cleared |
| `vue-router:scroll`: how far down each page was | sessionStorage | vue-router, for Back and Forward | from the first page on (empty until the first page turn) | the tab is closed |

No cookies, no statistics, nothing from other companies. The one exception is the Facebook box on /watch, and only after its button is pressed. It is `credentialless`: Chrome and Edge do not send Facebook the cookies it set earlier, and keep nothing of the box (without the attribute, 24 files and four addresses for Facebook's error reports stay behind). The price: a second press loads the pictures again.

**That is why there is no cookie banner.** Before adding statistics (Vercel's own too), a video, a map, a form or a giving box: correct the note, and ask anew whether visitors must agree first. `check:dist` fails if a page loads something from elsewhere, if the CSP opens for another address, or if the scripts use cookies or statistics or keep anything besides these two entries. It cannot see a cookie that the host sets by itself: after a change in Vercel's settings, look at the live headers (`curl -sI`, no `set-cookie`).

## 6. Performance budget

Enforced by `npm run check:dist` (gzip, 1 KB = 1024 bytes); measured without a blog; with one, shared JavaScript is 0.5 KB more.

| What | Budget | Now |
|---|---|---|
| Shared JavaScript (everything Home loads up front) | ≤ 62 KB | 59.1 KB. The rest is for words: about 1 KB more if every field were filled to its limit, half a KB with a blog. New code should save what it takes |
| `light-*.js` (lazy) | ≤ 12 KB | 11.98 KB: full. Whoever adds something takes something out |
| `land-*.js` (the land under the sky; lazy) | ≤ 5 KB | 4.3 KB |
| `wipe-*.js` (the page turn; lazy) | ≤ 2 KB | 1.3 KB |
| `room-*.js` (room beside the words; lazy, phones only) | ≤ 1.5 KB | 1.1 KB |
| CSS, heaviest page | ≤ 25 KB | 12.8 KB (`/calendar`) |

- Vue's Options API is compiled out (`vite.config.ts`): write `<script setup>` only.
- **Lazy pages.** Home and the 404 come with the first load; every other page is its own chunk with its own words (2–7 KB JS each), so no edit there can push the shared JavaScript over its budget. `prefetchLazyPages()` fetches them when the browser is idle, so turns stay instant. vue-router resolves lazy components *before* `beforeResolve`, so the paint only starts once the page is there. Pages that just print a date import `src/lib/dates.ts`, **never** `src/lib/calendar.ts`. The chunk builds its `Intl` formatters when it loads (`warmFormatters()`), not mid page turn.
- **Photos** (checked by `asset-optimizer`, not by the script): 640-px AVIF ≤ 80 KB, largest AVIF ≤ 200 KB; never upscaled; `loading="lazy"` unless in the first screen.
- **Scrolling and page turns hold 60 fps** on mid-range phones (check with CPU throttling ×4). To keep it so:
  - Animate `transform` and `opacity`; `mask-position` only for one-off sweeps.
  - Everything scroll-linked goes through the one loop in `src/light/`: no scroll listeners of your own, no layout reads per frame.
  - Memory counts as much as time: §4, "Old machines", before you add a `z-index`, `will-change`, `position: sticky` or a canvas.
  - Never `background-attachment: fixed`, live SVG filters, `filter:` on large scrolling elements, `backdrop-filter` or animated `box-shadow` on anything that scrolls.
- Lighthouse targets: Performance ≥ 95, Accessibility 100, Best Practices 100, SEO 100.

## 7. Conventions

- Components: PascalCase SFCs, `<script setup lang="ts">`, props typed with `defineProps<{...}>()`.
- **SSR-safe:** no `window`/`document` at module top level or unguarded in `setup`; no `new Date()` during render.
- Every page has exactly one `h1#page-title[tabindex="-1"]` (`ChapterOpening` provides it), headings that never skip a level, and, except Home and the 404, ends with `<NextChapter />`. `tests/pages.test.ts` checks every route.
- No copy in components; no colours, fonts or sizes outside `tokens.css` (use `var(--token)`).
- **Widths in `rem`:** the layout changes at `min-width: 48rem` (below it: `max-width: 47.99rem`) and at `60rem` (`59.99rem`), never at a number of px, so that a reader with larger text gets the layout that fits. `line.ts` asks the same question to choose between `data-way` and `data-way-s`; were they to disagree, the line would run through words. A test checks it.
- Every interactive element is keyboard-reachable with a visible focus style and at least `--touch` tall.
- External links go through `ExternalLink` (`rel="noopener"`, new tab, announced).
- Anything `vite.config.ts` imports, directly or not (`src/lib/{calendar,dates,serviceWords,postHtml}.ts`, `src/content/{schema,site,fill,events,ui}.ts`, `src/content/pages/blog.ts`), uses relative imports: the `@/` alias does not exist there.
- Commits: conventional style (`feat:`, `fix:`, `content:`, `docs:`, `chore:`).

## 8. For everybody

The yardstick is [WCAG 2.2](https://www.w3.org/TR/WCAG22/), level AA. These are the places where it would break first:

- **Read aloud.** The pieces of a `SplitText` are silent, and the sentence is said whole: a heading by its label (write `<SplitText as="h2">`, never a `SplitText` inside a heading), anything else by a hidden copy. Tests ask what is heard (`heard()` in `tests/heard.ts`), not for `textContent`. Drawings are `aria-hidden`.
- **Focus.** After a page turn it is on `#page-title`; after Back or Forward on the link the reader left by; a link to a place on the same page takes it along (`usePageTurn.ts`). The ring has the colour `--focus` of the element's own `data-tone`. If the ring lies on the other ground, set `--focus` there (Home's "Church Online", `.skip-link`). What is larger than the window wears the ring around its words (`NextChapter.vue`). The bar at the top stays only while the focus in it shows (`:focus-visible`): after a click or a tap it steps aside again.
- **Keys.** The first two stops are "Skip to content" and the Motion switch; both show only when a keyboard reaches them. ← and → turn the page, but not while words are marked, inside a control, or when the page is zoomed or wider than the window (`useChapterKeys.ts`). The same holds for a swipe, which also rests over the month.
- **The menu** opens and closes without our scripts as well (`command` and `commandfor`, in browsers since 2025).
- **Contrast.** Text 4.5:1, large text 3:1, marks that tell something 3:1 (`--mark`, not `--dawn`). Measure it against what is really behind: the sky changes while one scrolls. Where words pass the sunrise, a bank of night goes with them (`VisitMorning.vue`, `AboutTruths.vue`, `--bank-calm`).
- **Large text and narrow windows.** With the browser's text at 200 %, in a window of 195 px, and with the wide spacing of WCAG 1.4.12 no word may be cut off, covered or pushed out of sight. That is why sizes are in `rem`, large words on phones have a limit in `vw`, and `nowrap` stands only where there is room for certain.
- **Contrast themes** of Windows take the colour from everything that is painted. Such marks have a line under `@media (forced-colors: active)` in their component.
- **Motion:** §4. The page also follows the system's Reduce Motion while it is open, unless the reader has pressed our switch.

A checker such as axe finds a third of this at most. The rest is for the keyboard, a screen reader and a pair of eyes: `/verify` looks at the basics, and a new page deserves the whole list.
