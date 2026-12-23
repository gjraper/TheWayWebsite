> **Superseded on 2026-12-21.** Do not work from this file. The site has a new design, "First Light"
> ([DESIGN.md](DESIGN.md), [ADR 0007](decisions/0007-first-light.md)), and everything still open here
> has moved to [PLAN.md](PLAN.md). The book, the page curl and the file names below describe the
> previous version, and so does the `TODO(content)` rule: open questions are now in
> `src/content/data/to-confirm.json`. Kept for its background notes and the research in section 4.

# Handoff — continue in Claude Code

> Written 2026-12-02 at the end of a Claude (claude.ai) session, so Claude Code can pick up exactly here.
> **Start by reading:** `CLAUDE.md` → this file → `docs/ARCHITECTURE.md`, `docs/DESIGN.md`, `docs/CONTENT.md`, `docs/PLAN.md`.
> You are the **orchestrator** (see `CLAUDE.md` / `.claude/agents/orchestrator.md`). Delete this file once every item below is done or moved into `docs/PLAN.md`.

## 1. Where things stand

**Branch:** `feature/vue-redesign` (cut from `develop`; `main` = production on Vercel). **Nothing has been pushed.** Working tree clean apart from `Claude outputs/` (Greg's screenshot folder; never commit it).

| Commit | What |
|---|---|
| `3ff4b0d` | Full rewrite: Vue 3.5 + Vite 8 + vite-ssg + vue-router 5 + @unhead/vue 3 + TS 6; "Book of The Way" design; content in `src/content/`; image pipeline; CSP-less security headers; agent factory (`.claude/`, `docs/`) replacing the old `.agent/` Antigravity kit |
| `e62a9cf` | Scroll perf: desk moved to a fixed GPU layer (`body::before`), SVG noise → pre-rendered texture tiles; 60 fps at 4×/6× CPU throttle |
| `246a7da` | Page-curl engine `src/composables/pageCurl.ts` (replaced View Transitions; ADR 0006) |
| `9c3c71b` | Turn responsiveness (motion starts ~25 ms after click), ease-out curve, 1000/850 ms; header alignment fix (scroll owned by `usePageTurn`, router `scrollBehavior` only handles #anchors) |

All green at hand-off: `npm run typecheck`, `npm run test` (17 tests), `npm run build`.

**Confirmed facts from Greg:** Sunday service 9:00–10:30 (America/Chicago). No domain yet (he'll provide; then set `site.url` / `VITE_SITE_URL`, add sitemap + OG). Greg's Mac has **Reduce Motion ON** → he sees the fade, not the curl; he chose to **keep respecting Reduce Motion**. Git identity is now set in the repo (`user.name`, `user.email`).

## 2. What Greg asked for next (in progress — nothing implemented yet)

Greg's words: *"add #5, #3 but only if it can be done locally (I don't want to pay for actions), #4, #6 if possible, and #8 which was requested by the pastor to add a calendar with all the events. Pencil in some copy and I will edit it with the specifics. I like #11 as well. #12 (CMS) later, after the site is set up."* Also he asked whether #7 (prayer/contact form) and #9 (online giving) can be free with static hosting — **answer him (see §4) and let him choose before building them.**

Suggested order: A → B → C → D → E → F (each its own commit; run `/verify` before each).

### A. New chapters (#5 Plan Your Visit, #8 Calendar, #6 Watch)
> **Done 2026-12-02** (see `docs/PLAN.md`). Shipped differently from the notes below: CalendarPage is lazy-loaded with idle prefetch (ARCHITECTURE §6), date basics live in `src/lib/dates.ts`, unconfirmed events carry `draft: true` (shown on the page, kept out of .ics and JSON-LD), and the Sunday .ics lives at `/calendar/sunday-worship.ics`.

Proposed reading order (update `src/content/chapters.ts`, extend the `Chapter['id']` union, map components in `src/router/routes.ts`; prev/next, Contents, colophon and turn direction all follow automatically):

| # | id / path | Title |
|---|---|---|
| I | `home` `/` | The Way (title page) |
| II | `visit` `/visit` | Plan Your Visit |
| III | `about` `/about` | About Us |
| IV | `calendar` `/calendar` | Calendar |
| V | `watch` `/watch` | Watch & Listen |
| VI | `sister-churches` `/sister-churches` | Sister Churches |

**Placeholder copy rule (Greg will edit):** write warm, plausible placeholder copy in `src/content/**` only, and mark every invented fact with a `// TODO(content): …` comment on the line above. Never invent things that look authoritative on the live site without a marker (times, names, phone numbers). Add a checker (see C) that lists all `TODO(content)` markers.

**A1 – Plan Your Visit** (`src/content/pages/visit.ts`, `src/pages/VisitPage.vue`). Sections built from existing devices (ChapterOpening, Verse, CrossRef, RedLetter, Plate optional): *When & where* (pull from `site.ts`), *Your first Sunday* (a short timeline: arrive ~8:45 → worship 9:00 → message → prayer → fellowship until ~10:30), *What to wear* ("come as you are"), *Parking*, *Kids*, *Accessibility*, *Online instead?* (link to Watch), and an FAQ using `<details>` styled in the book look. Link to it from Home (e.g. a "Planning your first visit?" text-link in the Gather section) and from the Join Us block.

**A2 – Calendar** (pastor's request: "a calendar with all the events").
- Data: `src/content/events.ts` — `ChurchEvent { id, title, date 'YYYY-MM-DD' (first occurrence), start?/end? 'HH:MM' 24h, allDay?, location?, description?, category?: 'worship'|'study'|'prayer'|'community'|'special', repeat?: { freq: 'weekly' } | { freq: 'monthly', weekday: 0-6, nth: 1-5 | -1 }, until?: 'YYYY-MM-DD', exceptions?: string[] }`. Seed: Sunday Worship (weekly, 09:00–10:30, from `site.ts`) plus clearly-marked placeholders (e.g. midweek Bible study, monthly prayer night, community meal, Christmas Eve service 2026-12-24, Watch Night 2026-12-31). **Use relative imports in `events.ts` and the calendar lib** (they are also imported by `vite.config.ts`, where the `@/` alias doesn't exist).
- Pure lib `src/lib/calendar.ts` (unit-test it): `occurrences(events, fromDate, toDate)` expanding repeats, and `toICS(events)` (RFC 5545: CRLF, 75-octet line folding, `VTIMEZONE` America/Chicago — copy the block from the current `public/the-way-sunday-service.ics`, `RRULE:FREQ=WEEKLY` / `FREQ=MONTHLY;BYDAY=1SA`, stable `UID`s, `DTSTAMP`).
- Generated files via a small Vite plugin in `vite.config.ts`: `/calendar/all.ics` (subscribable feed) and `/calendar/<id>.ics` (per event); `configureServer` middleware for dev, `generateBundle` → `emitFile` for the **client** build only (vite-ssg runs a client and an SSR build). Then **delete** `public/the-way-sunday-service.ics`, point `site.calendarFile` at `/calendar/sunday-worship.ics`, and add a `vercel.json` header so `/calendar/*.ics` is served as `text/calendar` (the existing rule matches `/(.*).ics`; verify it still applies).
- Page `src/pages/CalendarPage.vue`: a month grid styled like a liturgical calendar (Sundays and special days as **red-letter days** in `--rubric`), prev/next month buttons, today marked; below it an "Upcoming" list (next ~10 occurrences: date, time, title, location, description, "Add to calendar" link → per-event .ics). Phone: compact grid (dots) + list as the primary view. "Subscribe" link: SSR renders the https `.ics` link; on the client (`onMounted`) also offer a `webcal://` link built from `location.host`.
- **Hydration:** SSR renders the build month. Initialise state from a build-time constant (add `__BUILD_DATE__` via `define` next to `__BUILD_YEAR__` and declare it in `env.d.ts`), then switch to the visitor's current month in `onMounted`. Never call `new Date()` during render.
- SEO: add `Event` JSON-LD for upcoming occurrences via `useHead` (script type `application/ld+json`) — and allow it in the CSP (JSON-LD isn't executed, so no CSP impact, but keep it out of the hash check).

**A3 – Watch & Listen** (`src/content/pages/watch.ts`, `src/content/sermons.ts`, `src/pages/WatchPage.vue`): "Join us live on Facebook Sundays at 9am" (from `site.ts`); a **click-to-load facade** for the Facebook Page Plugin (`https://www.facebook.com/plugins/page.php?href=<encoded site.social.facebook>&tabs=timeline&small_header=true&adapt_container_width=true`) — show a book-styled placeholder with a note that loading shows content from Facebook (which may set cookies) and a button; only then insert the iframe (keeps the page fast and private). Plus a placeholder "Recent messages" list (`title, date, speaker, scripture?, url`) linking out to the Facebook videos (`https://www.facebook.com/thewaypraise/videos`), marked `TODO(content)`.

### B. #4 Content-Security-Policy (in `vercel.json`)
> **Done 2026-12-02** (see `docs/PLAN.md`, ARCHITECTURE §5 "Content-Security-Policy"): beasties uses its default preload mode (`'swap'`/`'media'`/`'js'` add inline handlers or scripts), `scripts/check-dist.mjs` holds the hash check as a list of named checks for C to extend, `npm run preview:csp` serves dist with the real headers.
Start from: `default-src 'self'; script-src 'self' 'sha256-…'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; frame-src https://www.facebook.com; form-action 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'self'; upgrade-insecure-requests` (+ the form service's endpoint in `connect-src`/`form-action` if #7 is approved).
- The only inline script is the `cover-seen` snippet in `index.html`, **but vite-ssg minifies HTML**, so hash the script **as it appears in `dist/*.html`**. Add a post-build check (in `scripts/check-dist.mjs`, see C) that extracts every inline `<script>` without `src` and without `type="application/ld+json"`, hashes it, and **fails** if the hash isn't in `vercel.json`'s CSP (print the expected `'sha256-…'`). Don't rewrite `vercel.json` during the build (Vercel reads it from the repo).
- beasties currently uses `preload: 'swap'`, which injects an inline `onload=` handler (blocked by CSP). Switch to a CSP-safe strategy (`'body'` or `'media'` — check the installed beasties' supported values) and re-check there are no `on*=` attributes in `dist/*.html`.
- Vue `:style` bindings and beasties' inline critical CSS need `style-src 'unsafe-inline'` — acceptable.
- Test by serving `dist` with the CSP header applied (a tiny static server that also sets the header) and checking the console has no CSP violations on every route, including the Facebook facade after clicking.

### C. #3 Local checks only (no GitHub Actions — Greg doesn't want to pay; note: Actions are actually free for public repos and include free minutes for private ones on the Free plan — mention it once, but build the local version as asked)
- `.githooks/pre-push` (POSIX sh, executable) → `npm run verify`; register with `"prepare": "git config core.hooksPath .githooks || true"` in `package.json` (runs on `npm install`).
- `npm run verify` = typecheck + tests + `vite-ssg build` + `node scripts/postbuild.mjs` + `node scripts/check-dist.mjs`.
- `scripts/check-dist.mjs`: every chapter route pre-rendered (`dist/<route>.html` + `404.html`); no `dist/.vite`; JS ≤ 60 KB gzip and CSS ≤ 25 KB gzip per page (ARCHITECTURE §6); every `<img>` has `alt`, `width`, `height`; CSP hash check (B); lists `TODO(content)` markers from `src/content` — **warning** normally, **failure** when the hook sees a push to `refs/heads/main` (the hook reads `<local ref> <sha> <remote ref> <sha>` lines on stdin; pass `STRICT_CONTENT=1`).
- Optional `npm run audit`: Lighthouse against `vite preview` using the locally installed Chrome (`lighthouse` + `chrome-launcher` dev deps; ask Greg before adding if the install is large) with thresholds Perf ≥ 95, A11y 100, BP 100, SEO 100. Keep it out of the pre-push hook (too slow).
- Update `.claude/agents/qa-verifier.md`, `.claude/commands/verify.md`, `docs/ARCHITECTURE.md` §5 and the README.

### D. #11 Drag to turn
Let readers grab the page and turn it with their finger/mouse, the curl following in real time.
- **Touch:** set `touch-action: pan-y` on `.sheet` so vertical scrolling stays native; horizontal pointer drags (|dx| > 10 px and |dx| > |dy|·1.5) start a turn (dx < 0 → next chapter, dx > 0 → previous). Replace the current swipe-on-touchend logic in `src/composables/useBookNavigation.ts`.
- **Mouse:** only from the page edges/corners (≈ 48 px band at the sheet's right edge for forward, left edge for back; `cursor: grab`) so text selection still works. The `TurnCorners` dog-ears are natural handles.
- **Engine:** extend `PreparedTurn` in `pageCurl.ts` with a scrub mode: create the animations **paused**, `seek(p ∈ 0..1)` sets `currentTime = p·duration` on all tracks, `release(commit, velocity)` plays forward (`playbackRate` 1) or back (`playbackRate` −1) from the current point. Progress = |dx| / (0.8 · sheet width). Commit if progress > 0.33 or velocity > ~0.5 px/ms in the turn direction.
- **Router:** in `usePageTurn.ts`, add `beginDragTurn(direction)`: sets a flag so the next navigation's `beforeResolve` prepares the turn but `afterEach` does **not** auto-play; then `router.push(target)`. On cancel: release back to 0, then `router.replace(previous)` with turning disabled for that navigation and restore the previous `scrollY` (store it before the push), then remove the overlay — the overlay hides the swap. Back-direction drags: the new page's curl is built after navigation (already pre-painted under the still) — scrub that instead.
- Respect Reduce Motion (no drag-turn; a completed swipe just navigates with the fade). Keep keyboard/click turns unchanged. Unit-test the progress/commit decision as a pure function.

### E. Answer Greg on #7 / #9, then build what he approves (see §4)
### F. Then #12 CMS (later, per Greg). Also outstanding from `docs/PLAN.md`: sitemap + OG once the domain exists, Lighthouse run, real-device test (iPhone + Android).

## 3. How to verify (the tooling that was used)

- **Dev:** `npm run dev` (Greg usually has it running on http://localhost:5173). **Prod check:** `npm run build && npx serve dist` (honours `cleanUrls` + `404.html` like Vercel; `vite preview` does not serve `404.html`).
- **Reduce Motion:** Greg's Mac has it on. To see/test the curl, emulate `reducedMotion: 'no-preference'` in Playwright, or temporarily override `matchMedia` in the page.
- **Playwright checks used during the session** (Chromium, `npx playwright`; recreate as needed):
  - *Scroll fps:* `/about`, CPU throttle via CDP `Emulation.setCPUThrottlingRate` (×4 @1440×900 DPR2, ×6 @390×844 DPR3), scroll the page in 60-px steps per rAF, record rAF deltas → pass: median ≤ 17 ms, none > 33 ms.
  - *Turn fps + start-up:* press →/← (dispatch on `document.body`, not `window` — the key handler calls `target.closest`), read the `curl:prepare` / `curl:start` performance marks (start-up budget ≤ 50 ms normal, ≤ 150 ms at ×4), record rAF deltas between the `.curl__flat` animation's `startTime` and `startTime + duration` → median ≤ 17 ms.
  - *Curl frames:* wait for `.curl__flat` animations, pause all animations with duration > 500 ms, set `currentTime` to 25/40/55/70 %, screenshot → page must visibly bend, no seams.
  - *Header alignment:* scroll 600 px, turn, assert new `.sheet` top == 0 (desk padding 40 px on desktop).
  - *Stress:* alternating ←/→ every 60 ms ends on the right page with no overlay left (`.curl` count 0) and no console errors; Back button; 404; reduced motion → fade only, no cover.
- Headless software rendering exaggerates raster cost; the Claude desktop app's built-in browser pane throttles rAF when the window isn't focused — don't trust fps from either alone.

## 4. Research for #7 (prayer/contact form) and #9 (giving) — share with Greg, let him decide

**#7 Form — yes, free, no hosting:** a hosted form endpoint; the static site just POSTs to it and the service emails the pastor.
- **Web3Forms** — free plan 250 submissions/month, unlimited forms, no sign-up beyond an access key, hCaptcha + honeypot spam protection, custom redirect (web3forms.com/pricing). Recommended.
- Formspree free = 50/month (help.formspree.io account limits) — workable but tighter.
- Build: `PrayerForm.vue` (name, email optional, request, "share with prayer team?" checkbox, honeypot) on Plan Your Visit and/or About; progressive enhancement (works without JS via redirect to a thank-you route); add the endpoint to CSP `form-action`/`connect-src`. The access key is public by design (domain-restricted in the Web3Forms dashboard) — Greg must create it with the pastor's email.

**#9 Giving — no hosting needed, but card payments are never fee-free:**
- **Zeffy** — 0% platform and processing fees for nonprofits (funded by optional donor tips); hosted donation form we link/embed (zeffy.com). Needs the church's nonprofit status.
- **PayPal** confirmed-charity rate 1.99% + $0.49 per domestic donation (requires 501(c)(3) confirmation); standard rate higher.
- **Zelle** — no Zelle fees (bank-to-bank; the bank may charge on business accounts); no cards, no receipts, fraud-protection caveats — fine as an "other ways to give" line.
- Stripe Payment Links — no monthly fee, ~2.9% + $0.30 per card payment.
- Build (once Greg picks): a "Give" section (probably on Plan Your Visit or its own short chapter) with the provider's hosted link/button + "other ways to give" (in person, check, Zelle if offered). No payment code on our site.

## 5. Gotchas learned the hard way
- **CSS times:** the minifier rewrites `1300ms` → `1.3s`. Always read CSS durations with `cssTimeMs()` (`pageCurl.ts`).
- **Never** `background-attachment: fixed`, SVG `feTurbulence`, animated `filter`, or page-tall radial gradients inside `.curl` copies — each caused jank or start-up delay (see DESIGN §4/§5, ARCHITECTURE §6).
- Scroll on route change is owned by `usePageTurn` (`afterEach`); the router's `scrollBehavior` returns `false` except for #anchors. Don't reintroduce `{ top: 0 }` there — it breaks header alignment.
- `vite.config.ts` cannot use the `@/` alias for files it imports itself (use relative imports in anything it imports).
- `public/images/scenes/*` file names carry content hashes (immutable caching). Add/replace photos only via `assets-src/images` + `npm run images`.
- `_to_delete/` and `.verify/` are scratch folders; `Claude outputs/` is Greg's — never commit any of them.
- Vercel: framework Vite, build `npm run build`, output `dist`, `cleanUrls`, flat `dirStyle` (`about.html`, `404.html`).
