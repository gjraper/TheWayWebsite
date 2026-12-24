# 0007 — "First Light" replaces "The Book of The Way"

- **Status:** Accepted for `develop` (Greg, 2026-12-22). It goes live on `main` when Greg says so
- **Date:** 2026-12-21 · Supersedes 0006 (page curl) and the visual language of the first redesign
- **Since then:** under the sky lies North Austin instead of hills that could be anywhere ([0010](0010-north-austin-backdrop.md), 2026-12-23)

## Context
Greg asked for a cohesive, modern, stunning site driven by high-performance animation, and said the
current one was not getting there. The leather desk, parchment and page curl imitate an object; every
new idea had to be another piece of stationery, and motion had to stay nearly invisible to suit it.

## Decision
Start from what is truly the church's own: its hand-brushed logo, its name and its hour. One line of
ink continues the logo down every page; one WebGL sky goes from before dawn to nine o'clock; every
transition is a brush stroke. The six chapters, reading order, copy, facts, calendar engine, image
pipeline, CSP and static rendering stay.

- `src/light/` (sky, line, wipe, reveals) is hand-written, one lazy chunk, one animation loop. It
  replaces anime.js (≈ 25 KB gzip) and the DOM-cloning curl engine.
- The painted page turn is a single shader over the page, so its cost does not depend on the page.
- Motion preference is the system setting *or* the reader's own switch (`data-motion` on `<html>`).
- Type: Commissioner (flare axis) and Newsreader replace Cormorant, EB Garamond and Inter.

## Alternatives considered
- **Polish the book**: keeps the look that felt dated; motion stays constrained by the metaphor.
- **three.js / GSAP / Lenis**: 40–170 KB for things that take ~8 KB here; smooth-scroll libraries take
  scrolling away from the browser.
- **CSS scroll-driven animations only**: not in every browser, and cannot draw the line.

## Consequences
- The book remains on `feature/animejs-animations`; nothing about it was changed.
- Needs WebGL for the living sky; without it a still gradient stands in.
