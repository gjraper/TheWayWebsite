# 0001 — Vue 3 with Vite and vite-ssg (static pre-rendering)

- **Status:** Accepted
- **Date:** 2026-12

## Context

The old site was hand-written static HTML/CSS with duplicated markup across pages, copy embedded
in the HTML and CDN-loaded fonts and icons. Greg asked for a rewrite in Vue so the site is easier
to extend and for Claude agents to change safely. The site is small (three pages), content-led,
hosted on Vercel, and must load fast on phones and work for search engines and without JavaScript.

## Decision

Use **Vue 3.5** (`<script setup lang="ts">`) with **TypeScript 6**, built by **Vite 8**, and
pre-rendered to static HTML per route with **vite-ssg**. Routing with **vue-router 5** from an
ordered chapter list; head tags with **@unhead/vue 3**. Copy and facts live in typed modules in
`src/content/`. Tests with Vitest.

## Consequences

- Every route ships real HTML: fast first paint, good SEO, works before hydration; Vercel serves
  `dist/` as static files — no server.
- All code must be SSR-safe (no `window`/`document` at module scope or unguarded in `setup`).
- Typed content means a missing field fails `npm run typecheck` instead of rendering blank.
- A Node toolchain (≥ 22) is now required to edit the site; non-technical edits go through
  Claude (`/content`) or the simple files in `src/content/`.
- Alternatives rejected: Nuxt (more than needed for three static pages), plain SPA (blank HTML for
  crawlers and slow first paint), staying with hand-written HTML (duplication, no components).
