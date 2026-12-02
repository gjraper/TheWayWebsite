---
description: Change church copy or facts in plain English (times, address, beliefs, sister churches, captions)
argument-hint: '<the change in plain English, e.g. "service is now at 10am starting January">'
---

Content change requested: **$ARGUMENTS**

1. Restate the change precisely. If a needed fact is missing (new time, full address, the exact
   wording), ask Greg for it — do not invent it.
2. If not already on a working branch, create `content/<slug>` off `develop` (via `release-manager`
   or `git switch -c` yourself).
3. Delegate to `content-editor` with the Agent tool. Include the exact change, that facts are
   repeated in prose (grep all of `src/content` and `public/the-way-sunday-service.ics`), and the
   theology guard: any change to beliefs, the Five Truths, Scripture or the denominational note must
   come back marked NEEDS GREG'S CONFIRMATION with before/after text.
4. If the change also implies a photo or layout change, brief `asset-optimizer` / `frontend-engineer`
   as well.
5. Run /verify (a quick check is fine for a pure copy change: `npm run check` plus a look at the
   affected page's pre-rendered HTML).
6. Report to Greg in plain language: what the site now says, where, and anything awaiting his
   confirmation. Offer /ship.
