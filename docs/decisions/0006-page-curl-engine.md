# 0006 — Custom page-curl engine replaces View Transitions page turn

**Status:** Accepted (2026-12-02) · would be superseded by [0007](0007-first-light.md) (proposed) · Supersedes [0002](0002-view-transitions-page-turn.md)

## Context
The first page turn rotated a View Transitions snapshot of the viewport as one rigid plane. Greg's feedback: it looked like a blocky rectangle, and in his browser it was barely noticeable. A real page bends and folds. In addition, the turn duration was read with `parseFloat` from a CSS variable that the minifier rewrites from `1300ms` to `1.3s`, so in production builds parts of the motion collapsed to ~1 ms.

## Decision
Build a small page-curl engine (`src/composables/pageCurl.ts`, ~300 lines, no dependencies):
- Freeze the current page as a DOM clone of its visible area.
- Model the turn as paper: a flat part (one copy behind a sliding mask), a roll (12 thin 3-D slices on a cylinder; page on the front half, paper on the back half) and a turned-over part (one paper sheet), plus a cast shadow.
- Drive everything with pre-computed Web Animations keyframes (transform + opacity only) so it runs on the compositor.
- First iteration sliced the *whole* page into 30 3-D strips (90 layers, 30 copies); on a real Intel Mac that was too heavy, so only the rolling edge is sliced now (~7 copies, ~17 layers; start-up delay halved).
- Same code path in every modern browser; reduced motion → cross-fade.

## Alternatives considered
- **View Transitions + CSS 3-D** (previous): can only move a snapshot rigidly; cannot bend.
- **WebGL page-curl shader**: most realistic, but needs the page as a texture (html2canvas-style DOM rasterisation is slow and inaccurate) and adds a GPU dependency.
- **2-D projected strips** (tried): cheaper on the compositor but visibly banded/blocky — rejected on look.
- **Libraries (StPageFlip, turn.js)**: built for fixed-size page spreads, not long scrolling pages; heavier.

## Consequences
- Fluid, clearly visible bend on desktop and phone; measured 60 fps during the turn under 4×/6× CPU throttling.
- One-time setup (cloning + first paint) happens before the clock starts; on slow devices the turn begins a moment after the click rather than skipping frames.
- Clones must stay cheap: no page-tall gradients inside `.curl .sheet`; strip count capped (30 / 18 / 14 low-power).
