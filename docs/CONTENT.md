# Content guide — where the words live

> For anyone changing what the website **says**. You don't need to know Vue. Every fact and
> every sentence on the site lives in a small set of files in `src/content/`; the page designs
> read from them. Easiest of all: open Claude Code in the repo and say what you want, e.g.
> `/content the service is moving to 10am from January` — the `content-editor` agent does it.

## Rule of thumb

Words that church staff may change are in **`src/content/data/`**, one file per page or subject.
They are plain lists of names and texts, and the Desk (the editing app, [ADR 0008](decisions/0008-the-desk.md))
writes the same files. What is around them stays in TypeScript.

- **Words, facts, events, messages, sister churches** → `src/content/data/*.json`.
- **Blog posts** → `src/content/blog/<address>.json`, one file per post.
- **What a file may hold** (fields, lengths, checks) → `src/content/schema.ts`, the rulebook. A file
  that breaks it stops the build, with a message that says where; the site that is up stays up.
- **Labels, links, photographs, small words** (menu, buttons, footer, 404) → `src/content/ui.ts` and
  `src/content/pages/<page>.ts`. These files also hand the words from `data/` to the pages.
- Never put text in `.vue` files; never edit `src/content/images.generated.json` (it's generated).

### Facts are written once

Inside a sentence, write a fact as a token and the site fills it in:

| Write | The site says | From |
|---|---|---|
| `{time}` | 9am | `data/church.json` → `service.start` |
| `{times}` | Sundays at 9am | the same |
| `{end}` | 10:30am | `service.end` |
| `{early}` | 8:45am | a quarter of an hour before `service.start`: when a visitor might arrive |
| `{address}` | the full address on one line | `address` |

So a new service time is one change, in `church.json`: every sentence, the calendar files, "Next
service" and phrases like "nine o'clock in the morning" follow (`src/lib/serviceWords.ts`). Two things do
not: "About an hour and a half" in the first question of `visit.json`, and "a typical Sunday morning" above its
steps, should the service ever move to the afternoon.
A new time also belongs in the texts of [FOUND.md](FOUND.md) and everywhere they were pasted: Google, Facebook, Bing, the directories.

A new address follows on every page, too, but what describes the place does not: the ways by car and by bus and the question about Spanish in `visit.json`,
"north Austin" in `home.json` and `calendar.json`, `kind` in `site.ts`, FOUND.md, and the outside profiles again.
The **day** is fixed in code: many sentences say "Sunday".

### Waiting for the church to confirm

Pencilled-in copy is listed in `src/content/data/to-confirm.json`: where it is (`at`) and the question
to ask (`question`). When the church has answered, correct the words and remove the entry.
`npm run check:dist` lists what is still open. An event that is not certain also has `"draft": true`.

## "I want to change…"

Files are in `src/content/data/` unless another folder is given.

| I want to change… | File | Field(s) |
|---|---|---|
| The service time | `church.json` | `service.start`, `service.end` (24-hour, `"09:00"`) |
| The street address, the "Get Directions" map link | `church.json` | `address` (`mapsUrl` = the link). It leads to the church's own listing on Google Maps, never to a bare pin; until there is a listing, to the address (PLAN.md) |
| The Facebook links | `church.json` | `links.facebook` (also where we stream), `links.facebookVideos` |
| A page's title, the line under it, what Google shows for it | `visit`, `about`, `calendar`, `watch`, `sister-churches` `.json` | `page.title`, `page.line`; for Google `page.search?` (the headline, before the church's name; without it `page.title`) and `page.description` (at most about 155 characters are shown) |
| Home: welcome line, "The Heart of Our Community", the two ways to join, "Join Us This Sunday", what Google shows | `home.json` | `welcome`, `heart`, `gather`, `joinUs`, `description` |
| Plan Your Visit: introduction, first Sunday step by step, what to wear, parking, kids, accessibility, questions | `visit.json` | `intro`, `online`, `firstSunday.steps[]`, `wear`, `parking`, `kids`, `accessibility?` (without it the page leaves that note out), `onlineInstead`, `questions[]` |
| Our Beliefs, the truths ⚑ | `about.json` | `beliefs` (`opening`, `truthsIntro`, `truths[]`, `closing`). If the number of truths changes, `truthsIntro` says it in words |
| Our Story, the pastor | `about.json` | `story` |
| An event on the calendar (add, change, call off a date) | `events.json` | `events[]`: `id` (never rename), `title`, `date`, `start`/`end`, `repeat?`, `until?`, `exceptions?` (dates of a repeating event that are called off), `cancelled?` (the whole event is called off), `location?`, `online?` (also on Facebook Live: people's calendars get the link), `description?`, `category`, `draft?`. See below |
| Sunday Worship on the calendar | `events.json` | `sunday`: `title`, `description`, `exceptions?` (Sundays without a service). See below. Time and place are the church facts |
| Calendar page: introduction, "nothing else is planned", subscribe text | `calendar.json` | `intro`, `empty`, `subscribeHeading`, `subscribeText` |
| Watch & Listen: "Join Us Live", "Recent Messages" | `watch.json` | `live`, `messages` |
| The list of recent messages | `messages.json` | `messages[]`: `title`, `date`, `speaker`, `scripture?`, `url` (newest first). `url` leads to a video that stays: Facebook deletes live recordings after 30 days. May be empty: the page then only leads to the videos on Facebook |
| Sister Churches: "Growing Together", "Our Extended Community", the churches | `sister-churches.json` | `together`, `community`, `churches[]`: `name`, `service` (in their own language), `lang` (`en` or `es`), `address?`, `mapsUrl?`, `facebookUrl?` |
| The church's name, what stands after it in the browser tab and on Google, where the calendar file is | `src/content/site.ts` | `site.name`, `site.shortName`, `site.otherNames` (only search engines read these), `site.kind`, `site.copyrightHolder` |
| The website's own address, for shared links, search engines and calendar files | `src/content/site.ts` | `site.url`; a domain of the church's own: [DOMAIN.md](DOMAIN.md) |
| Menu, footer, "Next", "In 6 days", Motion switch, page not found | `src/content/ui.ts` | `ui` |
| Button and link labels, short headings such as "Parking", a photo's description or caption | `src/content/pages/<page>.ts` | `plate.alt`, `plate.caption`, … |
| "Praise & Worship" beside the logo | `src/content/pages/home.ts` | `home.title`: it is drawn, see DESIGN.md §6 |
| The order of pages | `src/content/chapters.ts` | order of the array (also of the menu and of "Next") |
| The photo itself | see "Add or replace a photo" below | |

⚑ = theological wording. Changes are made as asked but **confirmed with Greg before publishing**.

## Blog posts

While `src/content/blog/` has no post, the site has no blog: no page, no menu entry. With the first
post, "Blog" stands after Watch & Listen, and each post has the page `/blog/<file name>`.

```json
{
  "title": "…",
  "date": "2026-12-21",
  "author": "…",
  "summary": "One or two sentences for the list and for shared links.",
  "image": { "src": "/images/blog/name.webp", "width": 1600, "height": 1067, "alt": "What is in the picture" },
  "body": "The text."
}
```

- `image` is optional; the file goes in `public/images/blog/`.
- **The text** may have paragraphs, `## headings` and `### smaller headings`, `**bold**`, `*italic*`,
  `[links](https://…)` (or `/visit` for a page of ours), lists (`- `, `1. `), `> quotes` (set in red)
  and a line (`---`). Anything else, HTML included, is printed as it was typed.
- **A date in the future** keeps the post back until the first build on or after that day in Austin.
- The file name is the post's address: never rename it once it is published.
- The blog's own words ("Blog", its opening line, "Earlier post") are in `src/content/pages/blog.ts`.

To try the blog with test posts: `BLOG_DIR=tests/fixtures/blog npm run build`, then `npm run preview`.
Build again without it afterwards.

## Announce a special service

An event of the kind `special` (or `worship`) on one day, with a `start` and without `draft`, is the "Next service" on
every page once it comes before the next Sunday: "Tomorrow at 5pm: Christmas Eve Service". It stays there until its
`end` or, without one, until an hour after it began. Keep its `title` to about 30 letters: the line beside it leaves
little room. The words around the title are in `ui.ts`, `service.special`.

## Call off a date

Do not delete it: people who planned to come should see that it is off. The website keeps the date where it
was, crossed out, with the word "Cancelled" (`ui.ts`).

- **One date of a repeating event, or a Sunday:** add it to `exceptions`: `"exceptions": ["2026-12-27"]`.
  For a Sunday, every place that announces the next service then also says "No service this Sunday, December 27."
  and names the next one that takes place (`ui.ts`, `service.off` and `service.offToday`).
- **An event on one day:** `"cancelled": true`. Calendars that people subscribed to are told as well.

## Add or replace a photo

1. Put the **original, full-resolution** photo (JPEG or PNG, ideally ≥ 1600 px wide) in
   `assets-src/images/scenes/`, named in lowercase-with-dashes by subject: `youth-group.jpg`.
   To **replace** a photo, overwrite the existing file with the same name (`stage.jpg` = Home,
   `turf.jpg` = About, `sisterchurch.jpg` = Sister Churches) — no other change is needed.
2. Run `npm run images`. This writes responsive AVIF/WebP/JPEG versions to
   `public/images/scenes/` and updates `src/content/images.generated.json`.
3. Reference it by name in the page's content file and describe it:
   ```ts
   plate: {
     image: 'youth-group',
     alt: 'Teenagers laughing around a table during Wednesday youth night.',
     caption: 'Youth night on Wednesdays',
   },
   ```
4. **Alt text is required**: describe what's in the photo for someone who can't see it
   (people, place, action). Don't start with "Image of".
5. Commit the original *and* the generated files. (`asset-optimizer` checks sizes against the
   budget: the 640-px AVIF must be ≤ 80 KB.) File names include a content hash, so a replaced photo is never served stale from cache.

## Add a page (a new chapter)

Use `/new-page <name and purpose>`. Behind the scenes it needs three things:

1. A **chapter entry** in `src/content/chapters.ts` (add the `id` to the `Chapter['id']` type; its
   position in the array is its place in the reading order), and its words in `PAGES` in `vite.config.ts`.
2. **Words**: `src/content/data/<name>.json`, its fields in `src/content/schema.ts`, and
   `src/content/pages/<name>.ts` for labels and photographs (copy the shape of an existing page).
3. A **page component** `src/pages/<Name>Page.vue`, registered in `src/router/routes.ts` (this is
   the `frontend-engineer`'s part).

The menu, footer, "Next" link and page-turn direction update automatically from the order.

## Tone and voice

The site is the church's front door. Write the way the church speaks to a guest on Sunday morning.

- **Warm.** "We would love to have you join us." Speak to the reader as *you*; the church is *we*.
- **Plain.** Short sentences, everyday words. A first-time visitor or a non-native English
  speaker should understand every line. Avoid insider terms without a word of explanation.
- **Reverent.** Calm and sincere — no hype, no sales language, no exclamation marks in a row,
  no emoji, no ALL CAPS for emphasis.
- **Concrete.** Times, places and what to expect beat adjectives ("Sundays at 9am, in person
  and on Facebook Live").
- **Red letters sparingly.** Red (as Bibles print the words of Jesus) is reserved for key
  statements: the Five Truths, a central quote. At most two passages a page.
- **Scripture** is quoted exactly from the translation already used, with its reference; never
  paraphrased or invented.
- **Consistency.** "The Way Praise and Worship" in full on first mention, "The Way" after;
  "Sister Churches" capitalised as a page name; times as "9am" in running text.
- **Keep the original wording.** The redesign kept the old site's copy verbatim; rewording
  existing text is a deliberate decision for Greg, not a tidy-up.
