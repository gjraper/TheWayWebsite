# Design — "The Book of The Way"

> The website is a book. Every route is a page (a chapter) of a beautifully bound Bible-style volume lying open on a leather desk. Moving between pages is literally turning a page. Read this before any visual change.

## 1. Principles

1. **Reverent, warm, legible.** The site is the church's front door. Typography and whitespace do the work; ornament is restrained (thin rules, a few fleurons, gilt and rubric red used sparingly).
2. **The book metaphor is structural, not decorative.** Navigation is a *Contents* page. Pages have running heads, chapter numerals, verse numbers, folios (page numbers) and "turn the page" corners. Reading order is meaningful: Home → About → Sister Churches.
3. **Facts first.** Service time, address and how to watch online must be findable within one screen on every device.
4. **Motion with meaning, never in the way.** Page turns are ~0.9 s (0.7 s on phones), interruptible, and fully disabled under `prefers-reduced-motion`.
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
| `--ink-muted` | `#6e5e4d` | Captions, labels (5.4:1) |
| `--rubric` | `#9a2620` | "Red-letter" text: key truths, verse numbers, chapter numerals (6.6:1) |
| `--gilt` / `--gilt-light` | `#a87a24` / `#d8b25c` | Gilt edges, rules, ribbon fittings, focus rings on leather |
| `--ribbon` | `#7d1d1a` | Silk bookmark ribbon |

### Typography

| Role | Face | Notes |
|---|---|---|
| Display (chapter titles, title page) | **Cormorant Garamond** (variable) | Tight tracking, medium–semibold weight 500–600 |
| Body / verses | **EB Garamond** (variable) | 1.15–1.25 rem, line-height 1.65, `font-variant-numeric: oldstyle-nums`, hyphenation on |
| Labels, running heads, buttons | **Inter** (variable) | Uppercase small caps style, `letter-spacing: .14em`, 0.72–0.8 rem |

Fluid sizes are defined with `clamp()` in tokens (`--step--1` … `--step-6`).

### Bible devices (components)

| Device | Component | Description |
|---|---|---|
| Running head | `RunningHead` | Top of every sheet: `THE WAY` · chapter title · folio numeral, hairline gilt rule beneath |
| Chapter opening | `ChapterOpening` | Large rubric numeral (I, II, III), display title, italic epigraph, fleuron |
| Verse | `Verse` | Paragraph with a small rubric superscript verse number; optional drop cap |
| Red-letter | `RedLetter` | Key statements set in rubric italic (e.g. the Five Truths, quotes) |
| Plate | `Plate` | (alt text required) Photograph framed like a book illustration plate: double gilt hairline, numbered italic caption ("Plate I — …") |
| Cross-reference | `CrossRef` | Small boxed note in the margin (desktop) / inline (mobile) used for service times, address, links |
| Columns | `.columns` utility | Two-column text with a centre rule on ≥ 900 px, like a Bible page |
| Ribbon | `RibbonNav` | Crimson bookmark ribbon hanging over the top-right of the book; opens the Contents |
| Contents | `ContentsPanel` | Table of contents with dotted leaders and numerals; it's the site navigation |
| Turn corner | `TurnCorner` | Bottom corners show "← previous chapter" / "next chapter →" with a dog-ear that lifts on hover |
| Colophon | `Colophon` | The footer, set as a book imprint: location, contents, Facebook, © |
| Cover | `BookCover` | On a reader's first visit to Home (per session) a leather cover with the gilt logo opens to reveal the title page |

### Layout

- Desk: full-viewport leather gradient with a soft lamp-light radial highlight.
- Sheet: centred, `max-width: 62rem`, `margin-block: clamp(0rem, 3vw, 2.5rem)`. Stacked-page fore-edge on the right (layered box-shadows) and a gilt hairline edge. Inner gutter shadow on the left (spine side).
- Mobile (< 640 px): the sheet goes full-bleed (no desk margins), fore-edge hidden, ribbon shortens.
- Measure: body text max ~68ch; columns become single column below 900 px.

## 3. Pages & content (copy lives in `src/content/`)

| # | Route | Chapter title | Sections |
|---|---|---|---|
| I | `/` | *The Way* (title page) | Title page → Plate I (stage) → "The Heart of Our Community" → "Gather With Us" (in-person + online cross-refs, add-to-calendar) → "Join Us This Sunday" |
| II | `/about` | *About Us* | Plate II (turf) → "Our Beliefs" (intro verses, the Five Truths in red letter, denominational note) → "Our Story" (pastor) → Join CTA |
| III | `/sister-churches` | *Sister Churches* | Plate III (sister church, with attribution) → "Growing Together" → "Our Extended Community" (church entries) |
| — | `/:pathMatch(.*)*` | *A Blank Page* | 404 with link back to Contents |

## 4. Page-turn motion spec

**Where:** `src/composables/usePageTurn.ts` + `src/assets/styles/page-turn.css`.

**Mechanism:** View Transitions API on the root snapshot, because the root snapshot is exactly the viewport the reader was looking at (no scroll jumps, works for pages of any height).

1. `router.beforeResolve` computes direction from chapter order (`forward` | `back` | `fade`) and the sheet's horizontal bounds; it writes `data-turn="forward|back"` and CSS vars `--sheet-left`, `--sheet-right` on `<html>`.
2. It calls `document.startViewTransition(update)`, where `update` resolves after vue-router commits the route and Vue flushes the DOM; scroll is reset to top inside `update`.
3. CSS:
   - **forward**: `::view-transition-old(root)` is clipped to the sheet (`clip-path: inset(0 var(--sheet-right) 0 var(--sheet-left))`), `transform-origin: var(--sheet-left) 50%`, animates `rotateY(0 → -90deg)` with `perspective(2200px)` and darkening, sitting above the new page. `::view-transition-new(root)` is beneath, brightening from 0.82 → 1 (the shadow of the lifting page leaving it).
   - **back**: `::view-transition-new(root)` clipped to the sheet swings in `rotateY(-90deg → 0)` above the old page, which darkens slightly.
   - Easing `cubic-bezier(.45,.05,.2,1)`, duration `--turn-duration` (900 ms desktop, 700 ms < 640 px).
   - The ribbon has its own `view-transition-name: ribbon` so it stays still while the page turns beneath it.
4. **Reduced motion:** 180 ms cross-fade. **No View Transitions support:** instant navigation + 320 ms `ink-in` fade of the sheet content. Back/forward gestures the OS already animates (`hasUAVisualTransition`) are not animated again; a second click mid-turn skips the first turn to its end.
5. Inputs that turn pages: links, Contents, turn corners, **←/→ arrow keys** (ignored in form fields / with modifiers), **horizontal swipe** on touch (≥ 60 px, mostly horizontal).
6. After a turn: focus moves to the page `<h1>` (`tabindex="-1"`), which announces the new page to screen readers (no separate live region, to avoid double announcements). Keys/swipes are ignored while the page is pinch-zoomed and for key-repeat.

**First load ("opening the book"):** `BookCover` is server-rendered over Home and opened by a pure-CSS animation (0.45 s hold, 1.1 s swing on the left hinge), so it works before JS hydrates. An inline script in `index.html` adds `html.cover-seen` when `sessionStorage['tw-cover']` is set, which hides the cover instantly on repeat visits. Click or Esc skips it; it is only shown on arrival (never after an in-app page turn). Hidden for reduced motion.

## 5. Do / Don't

- ✅ Add new sections with the existing devices (Verse, RedLetter, Plate, CrossRef).
- ✅ Keep red-letter for genuinely key statements (max ~3 per page).
- ❌ No stock "card grids" with drop shadows, no gradients on text, no emoji, no carousels.
- ❌ Never put the page-turn on anything other than route changes.
- ❌ Never use `background-attachment: fixed`, SVG noise filters or CSS `filter`s on scrolling content — they made scrolling drop to ~20 fps. Use the pre-rendered texture tiles (see ARCHITECTURE §6).
- ❌ Never add a colour, font or size outside `tokens.css`.
