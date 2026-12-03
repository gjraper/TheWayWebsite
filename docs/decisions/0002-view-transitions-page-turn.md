# 0002 — Page turns with the View Transitions API

> **Status: Superseded by [ADR 0006](0006-page-curl-engine.md)** (2026-12-02) — the rigid snapshot rotation read as a "blocky rectangle" and was barely visible in some browsers.

- **Status:** Accepted
- **Date:** 2026-12

## Context

The design ([DESIGN.md](../DESIGN.md)) treats the site as a book; moving between routes should
feel like turning a page. Options: a JS animation library, Vue `<Transition>` on the router view,
a WebGL page-curl, or the browser's View Transitions API.

## Decision

Implement the turn in `usePageTurn()` with `document.startViewTransition` wired into vue-router,
animating the **root** snapshot clipped to the sheet with CSS 3D transforms
(`page-turn.css`). Direction comes from chapter order. Reduced motion → 180 ms cross-fade; no API
support → instant navigation with a 250 ms CSS fade.

## Consequences

- Zero added JavaScript dependencies; animation runs on the compositor from snapshots, so pages of
  any length turn without scroll jumps.
- The effect is a hinged rotation, not a physical curl — an accepted simplification.
- Browsers without View Transitions get the graceful fade; nothing breaks.
- Only route changes may use the turn (DESIGN.md §5); the ribbon has its own transition name so it
  stays still.
- Rejected: Vue `<Transition>` (both pages in the DOM at once, scroll/height problems), animation
  libraries (bundle cost against the 60 KB budget), WebGL curl (heavy, fragile, poor a11y).
