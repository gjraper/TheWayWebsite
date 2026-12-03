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
├── scripts/optimize-images.mjs
├── src/
│   ├── main.ts               # ViteSSG entry
│   ├── App.vue               # Desk + Book shell, page-turn host, ribbon nav
│   ├── router/routes.ts      # Ordered "chapters" — order drives turn direction & prev/next
│   ├── content/              # ALL copy & facts (site.ts, chapters.ts, pages/*.ts) — no copy in components
│   ├── composables/          # pageCurl (curl engine), usePageTurn (router wiring), usePageMeta (head/SEO), useBookNavigation (← → keys, swipe)
│   ├── components/           # Building blocks (RunningHead, ChapterOpening, Verse, RedLetter, Plate, CrossRef, RibbonNav, TurnCorners, Colophon, BookCover, ...)
│   │   └── icons/
│   ├── pages/                # One SFC per route (HomePage, AboutPage, SisterChurchesPage, NotFoundPage)
│   └── assets/styles/        # tokens.css, base.css, typography.css, page-turn.css
├── tests/                    # Vitest unit tests
├── index.html                # HTML shell + inline cover-seen script (runs before paint)
├── public/the-way-sunday-service.ics  # Add-to-calendar file (keep in sync with site.ts)
├── vercel.json               # Headers (caching, security), clean URLs
└── vite.config.ts
```

## 3. Data flow

- **Content is data.** Pages import typed objects from `src/content/`. To change a service time, address, or paragraph, agents edit `src/content/*`, never the component markup. See `docs/CONTENT.md`.
- **Chapters** (`src/content/chapters.ts`) define the reading order: `id`, `path`, `numeral`, `title`, `runningTitle`, `description` (SEO), `epigraph?`. `routes.ts` builds the route list from `chapters` (each chapter `id` is mapped to its page component there), so nav, prev/next links and turn direction always agree. Adding a page = chapter entry (extend the `Chapter['id']` union) + `src/pages/<Name>Page.vue` + one line in `routes.ts`.
- **Images** are referenced by *name* from content files (`plate.image`, with required `plate.alt`). `ResponsiveImage` reads `src/content/images.generated.json` to build `<picture>` with AVIF → WebP → JPEG `srcset`s and an inline blurred placeholder.

## 4. Page turning (summary — full spec in DESIGN.md §4)

- A custom **page-curl engine** (`src/composables/pageCurl.ts`), wired to vue-router in `usePageTurn.ts`. No View Transitions dependency, so it behaves the same in every modern browser.
- The visible page is frozen as a clone; only the rolling edge is sliced into ~12 thin 3-D slices on a moving cylinder, while the flat part is one copy behind a sliding mask and the turned-over part is one paper sheet. Everything runs on pre-computed Web Animations tracks (transform + opacity only), so the turn is compositor-driven at 60 fps.
- Direction from chapter order: forward → current page curls away; back → previous page curls in from the left; 404/reduced motion → short cross-fade.
- Geometry (`curlPose`, `easeTurn`, `cssTimeMs`) is pure and unit-tested in `tests/pageCurl.test.ts`.

## 5. Build & deploy

| Command | What it does |
|---|---|
| `npm run dev` | Vite dev server (http://localhost:5173) |
| `npm run build` | `vue-tsc --noEmit && vite-ssg build` → `dist/` with one pre-rendered HTML file per route, hashed & minified JS/CSS, critical CSS inlined |
| `npm run preview` | Serve `dist/` locally on http://localhost:4173 |
| `npm run typecheck` | `vue-tsc --noEmit` |
| `npm run test` | Vitest unit tests |
| `npm run images` | Regenerate `public/images` from `assets-src/images` (run after adding/replacing any photo) |
| `npm run check` | typecheck + tests + build (what `/verify` runs) |

**Vercel**: framework preset "Vite", build `npm run build`, output `dist`. `vercel.json` sets `cleanUrls`, immutable caching for `/assets/*` (Vite-hashed) and `/images/scenes/*` (content-hashed by the image pipeline), 7-day caching for logo/icons, `text/calendar` for the .ics, and security headers. `scripts/postbuild.mjs` removes `dist/.vite` so build manifests are never deployed. Set the production origin in `site.url` (or `VITE_SITE_URL` on Vercel) to emit canonical + Open Graph URLs. Node ≥ 22.

## 6. Performance budget (enforced by the `qa-verifier` agent)

- Total JS (gzip) per page ≤ 60 KB; CSS ≤ 25 KB gzip.
- Photos: AVIF (+ WebP only when smaller than JPEG) + JPEG at 640/960/1280/1600 px, never upscaled, file names carry a content hash. Budget: **640-px AVIF ≤ 80 KB; largest AVIF ≤ 200 KB** per photo.
- All photos: `width`/`height` (or aspect-ratio) set, `loading="lazy"` except the first plate on Home (`fetchpriority="high"`).
- **Scrolling must hold 60 fps on low-end hardware** (measured: rAF frame times while scrolling /about with Chrome CPU throttling ×4 desktop / ×6 mobile → median 16.7 ms, zero frames > 33 ms). Rules that keep it that way:
  - Never `background-attachment: fixed`; fixed backdrops go on a `position: fixed` layer (`body::before`) with `transform: translateZ(0)`.
  - Never live SVG filters (`feTurbulence`) or `filter:` on large/scrolling elements; textures are pre-rendered tiles in `public/images/textures` (generated by `npm run images`).
  - No `backdrop-filter`, `mix-blend-mode` or animated `box-shadow` on anything that scrolls; animate only `transform`/`opacity`.
- Lighthouse targets: Performance ≥ 95, Accessibility 100, Best Practices 100, SEO 100.

## 7. Conventions

- Components: PascalCase SFCs, `<script setup lang="ts">`, props typed with `defineProps<{...}>()`.
- No copy in components; no colours/sizes outside `tokens.css` (use `var(--token)`).
- Every interactive element is keyboard-reachable with a visible focus style.
- External links: `rel="noopener"` + `target="_blank"` via the `ExternalLink` component.
- Commits: conventional style (`feat:`, `fix:`, `content:`, `docs:`, `chore:`).
