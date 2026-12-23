---
description: Add a new chapter (page) to the book — content, page component, route, tests, design review, verify
argument-hint: '<page name and purpose, e.g. "Events — upcoming services and gatherings">'
---

Add a new page to The Way website: **$ARGUMENTS**

Read docs/CONTENT.md ("Add a page"), docs/DESIGN.md §2–§5 and docs/ARCHITECTURE.md §2–§3 first.

1. **Clarify** with Greg only what you cannot reasonably decide: the actual copy/facts for the page
   (never invent church facts, dates or Scripture) and where it sits in the reading order
   (default: after the last chapter). Propose a title, numeral, path and section outline using the
   Book devices (ChapterOpening, Verse, RedLetter, Plate, CrossRef, `.columns`).
2. **Plan** with TaskCreate: content → (photo) → page/route → design review → verify.
3. **Delegate** (parallel where independent):
   - `content-editor`: chapter entry in `src/content/chapters.ts` (incl. the `Chapter['id']` union),
     `src/content/pages/<name>.ts` with all copy, SEO description ≤ 155 chars, alt/captions.
   - `asset-optimizer` (only if a photo is supplied): add the original under
     `assets-src/images/scenes/`, run `npm run images`, report sizes.
   - then `frontend-engineer`: `src/pages/<Name>Page.vue`, register in `src/router/routes.ts`,
     `usePageMeta`, tests; confirm Contents, prev/next and turn direction include the new chapter.
   - then `design-steward`: review screenshots for fidelity to the Book metaphor.
4. Update docs: DESIGN.md §3 pages table, CONTENT.md table, PLAN.md if relevant.
5. Run /verify. Summarise for Greg and offer /ship.
