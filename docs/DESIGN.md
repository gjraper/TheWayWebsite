# Design — "The Book of The Way"

> The website is a book. Every route is a page (a chapter) of a beautifully bound Bible-style volume lying open on a leather desk. Moving between pages is literally turning a page. Read this before any visual change.

## 1. Principles

1. **Reverent, warm, legible.** The site is the church's front door. Typography and whitespace do the work; ornament is restrained (thin rules, a few fleurons, gilt and rubric red used sparingly).
2. **The book metaphor is structural, not decorative.** Navigation is a *Contents* page. Pages have running heads, chapter numerals, verse numbers, folios (page numbers) and "turn the page" corners. Reading order is meaningful: The Way → Plan Your Visit → About Us → Calendar → Watch & Listen → Sister Churches (`src/content/chapters.ts`).
3. **Facts first.** Service time, address and how to watch online must be findable within one screen on every device.
4. **Motion with meaning, never in the way.** Page turns are ~1 s (0.85 s on phones), interruptible, and fully disabled under `prefers-reduced-motion`. The only other motion is the scroll motion of §4a: four small effects that each say something about the book, play once, and are absent under reduced motion.
5. **Accessible by default.** WCAG 2.2 AA contrast, real headings, keyboard support for everything, focus moves to the new page's `<h1>` after a turn, and route changes are announced.

## 2. Visual language

### Colour tokens (`src/assets/styles/tokens.css`)

| Token | Value | Use |
|---|---|---|
| `--leather` / `--leather-deep` | `#3b1f17` / `#1f100b` | The desk/cover the book rests on |
| `--paper` | `#f6eedd` | Page surface (with subtle grain + vignette) |
| `--paper-shade` | `#eadcbf` | Gutter shadow, cards |
| `--ink` | `#1d1611` | Body text (contrast 15:1 on paper) |
| `--ink-soft` | `#4b3e33` | Secondary text (8.9:1) |
| `--ink-muted` | `#5f5041` | Captions, labels (6.7:1 on paper, 5.7:1 on paper-shade) |
| `--rubric` | `#9a2620` | "Red-letter" text: key truths, verse numbers, chapter numerals, red-letter days in the Calendar (6.8:1 on paper, 6.2:1 on the today cell) |
| `--gilt` / `--gilt-light` | `#a87a24` / `#d8b25c` | Gilt edges, rules, ribbon fittings, focus rings on leather. Never for text on paper (3.3:1) |
| `--ribbon` | `#7d1d1a` | Silk bookmark ribbon |

### Typography

| Role | Face | Notes |
|---|---|---|
| Display (chapter titles, title page) | **Cormorant Garamond** (variable) | Tight tracking, medium–semibold weight 500–600 |
| Body / verses | **EB Garamond** (variable) | 1.15–1.25 rem, line-height 1.65, `font-variant-numeric: oldstyle-nums`, hyphenation on |
| Labels, running heads, buttons | **Inter** (variable) | Uppercase small caps style, `letter-spacing: .14em`, 0.72–0.8 rem |

Fluid sizes are defined with `clamp()` in tokens (`--step--2` … `--step-6`).

Layout widths for the margin columns of list devices are tokens too: `--col-date` (13rem, date column of Upcoming / Recent Messages), `--col-time` (6.5rem, 4.5rem ≤ 480 px; timeline time column), `--col-note` (20rem, min width of a CrossRef in a grid, so at most two per row on the sheet), `--embed-facebook-max` (500px, Facebook's plugin limit). Small em ratios inside a device (e.g. the 1.9em day-number circle) are fine.

### Bible devices (components)

| Device | Component | Description |
|---|---|---|
| Running head | `RunningHead` | Top of every sheet: `THE WAY` · chapter title · folio numeral, hairline gilt rule beneath |
| Chapter opening | `ChapterOpening` | Large rubric numeral (I, II, III), display title, italic epigraph, fleuron |
| Verse | `Verse` | Paragraph with a small rubric superscript verse number; optional drop cap |
| Red-letter | `RedLetter` | Key statements set in rubric italic (e.g. the Five Truths, quotes) behind a 2px rubric bar (a `::before`, scaled by `--rl-bar`; see §4a). Written in word by word when scrolled to |
| Plate | `Plate` | (alt text required) Photograph framed like a book illustration plate: double gilt hairline, numbered italic caption ("Plate I — …") |
| Cross-reference | `CrossRef` | Small boxed note in the margin (desktop) / inline (mobile) used for service times, address, links |
| Columns | `.columns` utility | Two-column text with a centre rule on ≥ 900 px, like a Bible page |
| Ribbon | `RibbonNav` | Crimson bookmark ribbon hanging over the top-right of the book; opens the Contents |
| Contents | `ContentsPanel` | Table of contents with dotted leaders and numerals; it's the site navigation |
| Turn corner | `TurnCorner` | Bottom corners show "← previous chapter" / "next chapter →" with a dog-ear that lifts on hover |
| Colophon | `Colophon` | The footer, set as a book imprint: location, contents, Facebook, © |
| Cover | `BookCover` | On a reader's first visit to Home (per session) a leather cover with the gilt logo opens to reveal the title page |
| Order of service | `.timeline` in `VisitPage` | "Your First Sunday": an `<ol>`; times in a rubric Inter-label margin column (`--col-time`), a 1px gilt rule with a small rubric bullet per step (`::after` / `::before` of the step body, scaled by `--tl-rule` / `--tl-dot`; see §4a), display-face h3 titles, ink-soft text. Unfolds step by step when scrolled to |
| Questions | `.faq` in `VisitPage` | Native `<details>` between hairline `--rule`s; display-face question, rubric `+`/`−` marker, answer in ink-soft italic behind a 1px gilt hairline (not the rubric bar — that belongs to RedLetter) |
| Almanac month | `MonthGrid` | A real `<table>`, Sunday first, always 6 weeks; weekday labels over a gilt rule; **red-letter days** — Sundays and special services print their day number in rubric (the original meaning of "rubric"), special titles in rubric italic; today ringed in rubric on a paper-shade wash. < 640 px: titles become a dot per event (titles kept for screen readers); the Upcoming list is the primary view |
| Dated list | `.upcoming` / `.messages` | Hairline-ruled `<ol>`: Inter date label in a margin column (`--col-date`; rubric for red-letter days and for sermon dates), display h3 title, ink-muted meta, a text-link at the end. Stacks below 640 px |
| Facebook facade | `FacebookEmbed` | Click-to-load: a paper-bright panel with the double gilt hairline of a Plate, rubric Facebook mark, italic privacy note and a ghost button; nothing loads from Facebook until pressed. No-JS: plain link only |

### Layout

- Desk: full-viewport leather gradient with a soft lamp-light radial highlight.
- Sheet: centred, `max-width: 62rem`, `margin-block: clamp(0rem, 3vw, 2.5rem)`. Stacked-page fore-edge on the right (layered box-shadows) and a gilt hairline edge. Inner gutter shadow on the left (spine side).
- Mobile (< 640 px): the sheet goes full-bleed (no desk margins), fore-edge hidden, ribbon shortens.
- Measure: body text max ~68ch; columns become single column below 900 px.

## 3. Pages & content (copy lives in `src/content/`)

| # | Route | Chapter title | Sections |
|---|---|---|---|
| I | `/` | *The Way* (title page) | Title page → Plate I (stage) → "The Heart of Our Community" → "Gather With Us" (in-person + online cross-refs; links to Plan Your Visit and add-to-calendar) → "Join Us This Sunday" (directions + visit link) |
| II | `/visit` | *Plan Your Visit* | Intro verse → "When & Where" (verses, directions button, add-to-calendar) → "Your First Sunday" (order-of-service timeline) → four practical CrossRefs (wear, parking, kids, accessibility; 2 × 2) → "Online Instead?" → "Questions You May Have" (details FAQ) |
| III | `/about` | *About Us* | Plate II (turf) → "Our Beliefs" (intro verses, the Five Truths in red letter, denominational note) → "Our Story" (pastor) → Join CTA |
| IV | `/calendar` | *Calendar* | Intro verse → almanac month (MonthGrid with prev/next/today) → "Upcoming" (dated list, add-to-calendar per item) → "Subscribe to the calendar" (webcal + .ics) |
| V | `/watch` | *Watch & Listen* | "Join Us Live" (RedLetter + verses in `.columns`, Facebook button) → "From Our Facebook Page" (Facebook facade) → "Recent Messages" (dated list) |
| VI | `/sister-churches` | *Sister Churches* | Plate III (sister church, with attribution) → "Growing Together" → "Our Extended Community" (church entries) |
| — | `/:pathMatch(.*)*` | *A Blank Page* | 404 with link back to Contents |

## 4. Page-turn motion spec

**Where:** `src/composables/pageCurl.ts` (engine), `src/composables/usePageTurn.ts` (router wiring), `src/assets/styles/page-turn.css`. Decision record: [ADR 0006](decisions/0006-page-curl-engine.md).

**Look:** the page *bends*. The right edge lifts toward the reader, rolls over a moving fold (a cylinder) and sweeps left past the spine, showing the paper's plain underside, while the next page is revealed beneath with a soft cast shadow. Never a rigid rotating rectangle.

**Mechanism**
1. `router.beforeResolve` → `prepareTurn(direction)` freezes the current page on screen: the visible part of `.sheet` is cloned (off-screen blocks replaced by spacers) into a fixed overlay.
2. The router swaps the real page underneath. Scroll is owned by `usePageTurn` (the router's `scrollBehavior` only handles #anchors): the new page opens **lined up with the page being turned** — if the reader was scrolled into the old page, the new page's top edge is placed at the top of the screen, so no desk margin "jumps" into view behind the curl.
3. `afterEach` → `play()`:
   - **forward:** the old page curls away to the left, revealing the new page.
   - **back:** the new page is pre-painted *under* a frozen copy of the old page, then curls back in from the left over it.
   - **fade** (404 / reduced motion): 220 ms cross-fade.
4. The turning page is modelled the way paper turns, and only the bending part is sliced:
   - **flat part** (left of the fold): one page copy, uncovered by a sliding mask (outer/inner counter-translation);
   - **roll**: 12 thin 3-D slices around a cylinder (8 on low-power devices); the half facing the reader shows the page (each slice's copy slides so the page rolls over), the half facing away is plain paper; static shading per slice;
   - **turned-over part**: one plain paper sheet lying on top, growing leftwards;
   - plus a cast shadow and a soft dim on the page beneath.
   About 7 page copies and ~17 animated layers; only transform/opacity animate (compositor-only).
5. The clock starts one frame after the overlay is painted (back turns are pre-painted under the frozen page and start immediately), so no part of the turn is lost to a rasterisation hitch.
6. Duration `--turn-duration`: **1000 ms** desktop, **850 ms** < 640 px. Easing `easeTurn(t) = 1 − (1 − t)^2.4`: the page moves the instant it is touched, then settles (an ease-in curve felt laggy). Read durations with `cssTimeMs()` (the minifier rewrites `1000ms` as `1s`). **Responsiveness budget:** motion starts ≤ 50 ms after the click on a normal machine (≤ 150 ms at 4× CPU throttling), measured with the `curl:prepare` / `curl:start` performance marks.
7. Inputs that turn pages: links, Contents, turn corners, **←/→** (ignored in form fields, with modifiers, on key-repeat, or while pinch-zoomed), **horizontal swipe** (≥ 60 px, mostly horizontal, not while zoomed). A new turn during a turn snaps the current one to its end. OS-animated back gestures (`hasUAVisualTransition`) are not animated twice.
8. After a turn focus moves to the page `<h1>` (`tabindex="-1"`), which announces the page to screen readers.

**Performance rules for the curl** (verified: 60 fps during the turn at 4× desktop / 6× mobile CPU throttling)
- Page copies never carry the page-tall radial vignette; only the big flat copy keeps the paper grain — roll slices and the paper underside are plain (each cut measurably shortened the start-up delay).
- Keep roll slices ≤ 12 and keyframes ≤ ~40; never animate layout properties or filters; never slice the flat part of the page.

**First load ("opening the book"):** `BookCover` is server-rendered over Home and opened by a pure-CSS animation (0.45 s hold, 1.1 s swing on the left hinge), so it works before JS hydrates. An inline script in `index.html` adds `html.cover-seen` when `sessionStorage['tw-cover']` is set, which hides the cover instantly on repeat visits. Click or Esc skips it; it is only shown on arrival (never after an in-app page turn). Hidden for reduced motion.

## 4a. Scroll motion spec

**Where:** `src/motion/` — a lazy chunk (anime.js 4): `timing.ts` (every duration, delay, distance and easing), `effects.ts` (the four effects), `scan.ts` (arming and undoing), `quiet.ts` (when it is allowed to work), `install.ts` (the gate). Engineering summary: ARCHITECTURE §4a.

**Look:** quiet and bookish — things settle into place (ease-out), rules are drawn like a pen stroke (ease-in-out); 380–900 ms per element, distances ≤ 12 px, no overshoot except the fleuron's barely perceptible spring. Each effect means something; none is decoration.

| Effect | Where | What happens | Meaning |
|---|---|---|---|
| Order of service unfolds | `.timeline` (Plan Your Visit) | Per step, 220 ms apart (closer when several arrive at once, so none waits more than 400 ms): rubric bullet grows, time label slides in 10 px from the margin, title and text rise 8 px, the gilt rule is drawn down to the next step | The morning plays out in order |
| Red letters are written in | The Five Truths (About), `RedLetter` | The gilt numeral / rubric bar first, then the sentence word by word (each word rises 4 px; a sentence takes ≤ 900 ms however long it is), then the citation. The truths follow one another, never all at once | Key truths are *written*, as a rubricator adds the red by hand |
| Red-letter days ripple | `MonthGrid` (Calendar) | On prev / next / today the days that have events fade in from 90 % scale in date order; the whole ripple ≤ 700 ms | The month's red-letter days are marked as the leaf is turned |
| Fleurons bloom | every `.fleuron` | Fades in while turning from −20° and 80 % scale, with a soft spring (bounce 0.12, 700 ms). The cross in `JoinUs` (`data-motion="still"`) fades and settles without turning | The printer's flower opens at the end of a passage |

**Rules**
1. **Lazy and optional.** The chunk is fetched in a quiet moment (never while the reader is scrolling or has only just paused) and never under `prefers-reduced-motion` (reduced motion = no scroll motion at all, not a shorter one). If it fails to load, the page is simply the page.
2. **Never hide what is on screen.** An effect may only *arm* (hide or pose) an element that is entirely below the fold and below anything the reader has already scrolled past; everything visible on arrival stays exactly as pre-rendered. The one exception is the Calendar ripple, which answers the reader's own click.
3. **Play once.** Scrolling back up never replays; when an effect finishes, its inline styles and word spans are removed (at the next quiet moment) and the page is byte-for-byte what was rendered.
4. **Never during a page turn.** Everything is undone before the page is frozen for the curl and re-armed only when the turn has settled.
5. **`transform` and `opacity` only.** Rules are "drawn" by scaling pseudo-elements through CSS variables that only the motion layer sets and that rest at 1: `--tl-rule` and `--tl-dot` (timeline rule and bullet), `--rl-bar` (RedLetter bar). Never give them another value in CSS.
6. **One place for numbers.** Every timing constant lives in `src/motion/timing.ts`; its tests hold each element to 380–900 ms and ≤ 12 px.
7. **Text stays whole for screen readers** while it is split into words, and the copy is never altered.
8. **Never on paper, never late.** Everything is undone before printing; anything that could not be prepared before the reader arrived is simply shown, with no effect — the reader's scrolling always wins over the motion. Timeline steps and Truths each start as they themselves come into view, in page order, and nothing in view stays hidden for more than 400 ms.

**Previewing with Reduce Motion on:** open any URL with `?motion=on` on the dev server (compiled out of production builds; page turns still follow the OS setting).

## 5. Do / Don't

- ✅ Add new sections with the existing devices (Verse, RedLetter, Plate, CrossRef).
- ✅ Keep red-letter for genuinely key statements (max ~3 per page). Exception: red-letter *days* in the Calendar (Sundays, special services) and dates in dated lists are rubric by convention — they are numerals, not prose.
- ✅ Lay out groups of CrossRefs so no row is left with a lone orphan (use `--col-note`).
- ❌ No stock "card grids" with drop shadows, no gradients on text, no emoji, no carousels.
- ✅ New motion goes through `src/motion/` (an effect in `effects.ts`, its numbers in `timing.ts`, a `data-motion` hook in the markup) and is added to the §4a table with its meaning. If it has no meaning, it is not added.
- ❌ Never put the page-turn on anything other than route changes.
- ❌ Never hide or move content that is already on screen, never replay or loop an effect, never run one during a page turn, and never animate anything but `transform` and `opacity` (§4a).
- ❌ No bounce, wobble, parallax or scroll-linked scrubbing; nothing that spins. The fleuron's soft spring is the only overshoot in the book.
- ❌ No scroll-in or entrance effects written as CSS `transition`/`@keyframes` in components — they bypass the below-the-fold rule and the undo before a page turn. (Hover and open/close states, e.g. the dog-ear and the Contents, are fine.)
- ❌ Never use `background-attachment: fixed`, SVG noise filters or CSS `filter`s on scrolling content — they made scrolling drop to ~20 fps. Use the pre-rendered texture tiles (see ARCHITECTURE §6).
- ❌ Never add a colour, font or size outside `tokens.css`.
