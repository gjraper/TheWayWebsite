# 0003 — Plain CSS with design tokens

- **Status:** Accepted
- **Date:** 2026-12

## Context

The original requirement was "vanilla CSS with a structured design system". The Book design has
a small, distinctive palette (paper, ink, rubric, gilt, leather) and a fluid type scale. Agents
editing styles need one obvious place for every colour, font and size.

## Decision

Use plain CSS: global files in `src/assets/styles/` (`tokens.css`, `base.css`,
`typography.css`, `page-turn.css`) and scoped `<style>` in components, consuming only
`var(--token)` values. No utility framework, no CSS-in-JS, no preprocessor.

## Consequences

- One source for every visual value; a redesign of colour or type is a token edit.
- `design-steward` enforces "no colour, font or size outside `tokens.css`" in review.
- CSS stays well under the 25 KB gzip budget; nothing to learn beyond CSS.
- Rejected: Tailwind (utility markup fights the bespoke book devices and the "vanilla" requirement),
  Sass (custom properties and `clamp()` cover what we need natively).
