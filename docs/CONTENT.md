# Content guide — where the words live

> For anyone changing what the website **says**. You don't need to know Vue. Every fact and
> every sentence on the site lives in a small set of files in `src/content/`; the page designs
> read from them. Easiest of all: open Claude Code in the repo and say what you want, e.g.
> `/content the service is moving to 10am from January` — the `content-editor` agent does it.

## Rule of thumb

- **Facts** (name, address, service time, links) → `src/content/site.ts`.
- **Words on a page** → `src/content/pages/<page>.ts`.
- **Page titles, order and search descriptions** → `src/content/chapters.ts`.
- **Sister churches** → `src/content/sisterChurches.ts`.
- Never put text in `.vue` files; never edit `src/content/images.generated.json` (it's generated).

Facts also appear **inside sentences** (for example "Sundays at 9am" is written out in several
places). When a fact changes, search the whole `src/content` folder for the old value, e.g.
`grep -rniE '9 ?am|9:00|nine' src/content`, and update every hit.

## "I want to change…"

| I want to change… | Edit this file | Field(s) |
|---|---|---|
| The church's name | `src/content/site.ts` | `site.name`, `site.shortName` (running heads), `site.copyrightHolder` |
| The tagline under the name | `src/content/site.ts` | `site.tagline` |
| The description Google shows for the site | `src/content/site.ts` | `site.description` |
| The street address | `src/content/site.ts` | `site.address.street`, `.city`, `.region`, `.postalCode` + also `public/the-way-sunday-service.ics` (`LOCATION`) |
| The "Get Directions" map link | `src/content/site.ts` | `site.address.mapsUrl` |
| The service day or time | `src/content/site.ts` | `site.service.day`, `.time` (e.g. `'9:00 AM'`), `.timeLabel` (`'Sundays at 9am'`), `.timeWords` (title page) — then grep for the old time (it is repeated in `site.description`, `chapters.ts` descriptions and `pages/home.ts` → `gather`) and update `public/the-way-sunday-service.ics` |
| Where we stream online | `src/content/site.ts` | `site.service.online.platform`, `.online.url` |
| The Facebook page link | `src/content/site.ts` | `site.social.facebook` |
| The title page words (kicker, place, welcome) | `src/content/pages/home.ts` | `home.titlePage` |
| "The Heart of Our Community" | `src/content/pages/home.ts` | `home.heart` (`heading`, `verses[]`, `quote`, `link`) |
| "Attend in-person or join us online" | `src/content/pages/home.ts` | `home.gather` (`intro`, `inPerson`, `online`, `calendarLabel`) |
| "Join Us This Sunday" box | `src/content/pages/home.ts` | `joinUs` (`heading`, `text`, `cta`) |
| Our Beliefs intro / closing note | `src/content/pages/about.ts` | `about.beliefs.verses[]`, `.closing` ⚑ |
| The Five Truths | `src/content/pages/about.ts` | `about.beliefs.truthsIntro`, `.truths[]` ⚑ |
| Our Story / the pastor | `src/content/pages/about.ts` | `about.story` (`opening`, `quote`, `pastorHeading`, `pastor[]`) |
| "Growing Together" text | `src/content/pages/sisterChurchesPage.ts` | `sisterChurchesPage.together` |
| "Our Extended Community" intro | `src/content/pages/sisterChurchesPage.ts` | `sisterChurchesPage.community` |
| A sister church's details | `src/content/sisterChurches.ts` | the church's entry: `name`, `service`, `lang?`, `address?`, `mapsUrl?`, `facebookUrl?` |
| A photo's description (alt text) or caption | the page's file in `src/content/pages/` | `plate.alt`, `plate.caption`, `plate.credit?` |
| A page's title, running head, epigraph | `src/content/chapters.ts` | `title`, `runningTitle`, `epigraph` |
| What Google shows for one page | `src/content/chapters.ts` | `description` (≤ 155 characters) |
| The order of pages | `src/content/chapters.ts` | order of the array (also the order of turning pages and of the Contents) — renumber `numeral`s |
| The photo itself | see "Add or replace a photo" below | — |

⚑ = theological wording. Changes are made as asked but **confirmed with Greg before publishing**.

## Add a sister church

Add an entry to the array in `src/content/sisterChurches.ts`:

```ts
{
  name: 'Grace Fellowship Pflugerville',
  service: 'Join us on Sundays at 11am',   // in the church's own language
  address: '123 Example Rd, Pflugerville, TX 78660',   // optional
  mapsUrl: 'https://maps.app.goo.gl/…',                 // optional, full https:// link
  facebookUrl: 'https://www.facebook.com/…',            // optional
  // lang: 'es',                                        // set if the service line isn't English
},
```

Only include the fields you actually know. Entries appear on the page in array order.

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

1. A **chapter entry** in `src/content/chapters.ts` — `id`, `path` (e.g. `/events`), `numeral`
   (`IV`), `title`, `runningTitle`, `description`, optional `epigraph`; add the `id` to the
   `Chapter['id']` type. Its position in the array is its place in the book.
2. A **copy file** `src/content/pages/<name>.ts` with the page's headings, verses, quotes and
   plate captions (copy the shape of an existing page file).
3. A **page component** `src/pages/<Name>Page.vue`, registered in `src/router/routes.ts` (this is
   the `frontend-engineer`'s part).

The Contents, previous/next links and page-turn direction update automatically from the order.

## Tone and voice

The site is the church's front door. Write the way the church speaks to a guest on Sunday morning.

- **Warm.** "We would love to have you join us." Speak to the reader as *you*; the church is *we*.
- **Plain.** Short sentences, everyday words. A first-time visitor or a non-native English
  speaker should understand every line. Avoid insider terms without a word of explanation.
- **Reverent.** Calm and sincere — no hype, no sales language, no exclamation marks in a row,
  no emoji, no ALL CAPS for emphasis.
- **Concrete.** Times, places and what to expect beat adjectives ("Sundays at 9am, in person
  and on Facebook Live").
- **Red-letter sparingly.** Rubric red italic is reserved for genuinely key statements — the
  Five Truths, a central quote. At most about three per page; it loses power when overused.
- **Scripture** is quoted exactly from the translation already used, with its reference; never
  paraphrased or invented.
- **Consistency.** "The Way Praise and Worship" in full on first mention, "The Way" after;
  "Sister Churches" capitalised as a page name; times as "9am" in running text.
- **Keep the original wording.** The redesign kept the old site's copy verbatim; rewording
  existing text is a deliberate decision for Greg, not a tidy-up.
