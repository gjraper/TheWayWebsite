# Design — "First Light"

> The church is called The Way, and it gathers at nine in the morning. The website is that morning:
> it begins in the dark before dawn, and one line of ink — the last stroke of the hand-lettered
> logo — leads the reader through every page into daylight. Read this before any visual change.
> (Decision record: [ADR 0007](decisions/0007-first-light.md).)

## 1. The three ideas (everything hangs on these; add nothing that competes)

1. **The line.** The tail of the *y* in the logo leaves the logo and runs down the page, drawn as the
   reader scrolls. It is the way. It links sections, dives behind photographs, ties a loop or
   writes a cross or a note at a turning point (§4), and at the foot of every page it becomes the T of
   the logo and writes the rest. It leads *between* things; it never runs through text.
2. **The light.** One living sky stands behind the whole site. `day` runs 0 → 1: half past five in
   the dark → nine o'clock, clear. Each chapter begins at its own hour; scrolling moves the morning
   on. Reading sections are solid *ground* that rises over the sky with a torn brush edge. At the foot
   of the sky lies the place itself: North Austin, looking south at first light (§4, "The land").
3. **The brush.** Every transition is a brush stroke: pages change under three broad strokes of
   night, photographs are swept into view, buttons and links fill with a stroke of dawn, headings
   are underlined by one dry stroke. There is no other decorative device.

Principles: facts first (service time, address and the two main actions are on Home's first screen);
short, plain words; big type, few elements, generous space; people and the real room, never stock.

## 2. Colour (`src/assets/styles/tokens.css`)

| Token | Use |
|---|---|
| `--night`, `--night-2`, `--night-3` | The dark ground, raised surfaces and hairlines on it |
| `--dawn` | The line on morning ground, brush marks. Not for text |
| `--gold` | Accent text, focus and hover fills on night |
| `--morning`, `--morning-2`, `--morning-3` | Daylight ground, sunk and raised surfaces |
| `--ink`, `--ink-soft` / `--light`, `--light-soft` | Text and secondary text on morning / on night |
| `--red-letter` | Key statements on morning (as Bibles print the words of Jesus in red). ≤ 2 passages a page |

**Always style with the roles** `--bg --bg-raised --fg --fg-soft --accent --rule --rule-strong --focus --mark`.
They flip with `data-tone="night|morning"`, which every full-width section sets. The navigation bar
and the line read `data-tone` too. `--mark` is for small brush marks that tell something (+ and − of a question, today in the
month, the page or the hour the reader is at): they need 3:1, and `--dawn` has only 2.6:1 on morning. All text ≥ 4.5:1 *where it is read* — on the sky, put light text in
the upper part of the screen at `day` ≤ 0.46, and ink text only at `day` ≥ 0.7.

## 3. Type and layout

- **Commissioner with its flare open** (`.poster .heading .subheading`): a humanist sans whose stems
  end like pen strokes. Tight, 580 weight. **Newsreader** for reading (`body`, `.lead`). `.ui` =
  Commissioner, no flare, for controls and small facts.
- Sizes only from the tokens: `--t-s --t-m --t-l` text, `--h-s --h-m --h-l` headings, `--x-m --x-l --x-xl` posters.
- **No** uppercase tracked labels, eyebrows above headings, numbered section markers, pills, card
  grids with shadows, or centred everything. Hierarchy comes from size and space. Compose
  asymmetrically: text to one side, the line in the space that is left.
- Section = full width, `position: relative`, `data-tone`. Contents in `.wrap` (z 2, above the line).
  `.ground` = solid; `.ground--torn` / `.ground--torn-end` = brushed top / bottom edge **where ground
  meets sky** (nowhere else). `.section` adds the vertical padding.
- Reading text ≤ `--measure`. Touch targets ≥ `--touch`. Phones first: check 390 px, in a high window and in a low one (390 × 664: what Safari's bars leave).

## 4. Motion

All of it is in `src/light/`, which is loaded after the page (one loop; the page turn is a small file of its own). Pages only write attributes:

| Attribute | Effect |
|---|---|
| `data-sky="from,to"` | On a see-through section: the part of the morning it covers |
| `data-way="x"`, `"x,y"` | Waypoint of the line: x % of the page width, y % of this element's height. On an empty, absolutely placed `<span aria-hidden>`. Words after it: `loop`, a shape (`cross`, `duet`, `pair`, `quarter`, `eighth`, `half`, `clef`; `clef:1.2` = a fifth larger; see below), `own` (x % of the element), `pen` (only in the footer: the line ends inside the first stroke of the logo, which then writes itself). `data-way-s` = the same for the phones' layout (under `48rem`: 768 px at the usual text size), see "On a phone" below. The line may cross *behind* an opaque card or photograph. `data-way-wait` (ms, first waypoint) = hold the line until the logo is written |
| `data-keep` | On a card: on a phone the line keeps clear of all of it, not only of the words on it. `data-keep="off"`: words that travel with the screen; the line takes no notice of them |
| `data-reveal="rise"` | Rises and fades in on arrival, once |
| `data-reveal="words"` | On a heading (`<SplitText as="h2">`): comes up word by word |
| `data-reveal="sweep"` | Swept in by a brush (photographs; put it on a wrapper, never on a parent of other reveals) |
| `data-ink` | On a `<SplitText>`: words light up as they are read (≤ 1 per page) |
| `data-scrub="in,out"` | `--p` goes 0 → 1 while the element crosses the screen (in: its top at `in` × screen height; out: its bottom at `out` × height). Use it in CSS `calc()` on `transform`/`opacity`/`scale`. Always write the resting value as the fallback for calm motion: `var(--p, 1)`. With a third value, `in,out,steps`, `--p` is the number of steps reached instead (0, 1 … `steps`): for a scene with many words, which is then styled again only when one of them has to move |
| `.stroke` | One dry stroke under a heading; drawn when it has a reveal |
| `.enter`, `.enter-soft` | Page titles entering (CSS only). Only in the first screen |

### The land

Under the sky lies what one sees from the church's part of town, looking south (chosen by Greg, 2026-12-23; [ADR 0010](decisions/0010-north-austin-backdrop.md)):
downtown on the horizon, where the sun comes up; right of downtown, about half as high, the UT Tower and West Campus; the hill country behind them;
and before it all tree tops, with flat roofs and small houses in them.

- **It is the foot of the sky, not a picture of its own.** It never moves, it is never brighter than the words before it, and nothing in it asks to be looked at.
  What the picture lives from is the red-orange of the sun above it.
- **The tower is a detail for those who know the town**, never a focal point: its true shape, at its true size beside downtown. At night it is lit as after a football
  game that was won, the shaft white and the top orange (`#BF5700`, seen as light). Those lights go out between `day` 0.2 and 0.4, as the lamps in the windows do.
- **The horizon** lies at 76.5 % of the height of the sky (`--horizon` and `--sky` in `tokens.css`; `FAR` in `src/light/sky.ts` is the rest, and a test compares the two). The gradient
  in `base.css` that is there before the living sky, or instead of it, ends at a plain at the same height, and so does the living sky before the land has come: nothing jumps.
- **In narrow windows the city stands between the words of Home's first screen and its first button** (under `48rem`; not in a low one, such as a phone held sideways, nor on a 320 px screen, where the address takes two lines, nor on one of up to 359 px while the words for a special service take two). `--words`
  (`tokens.css`) says how far down that gap is when the words stand close together, and `--roofs` what the towers need beyond the space on a phone; where the horizon would lie higher,
  the sky is painted that much higher than the window. So whoever changes the type, the lines or the spaces of that screen looks at 390 × 664, 375 × 547, 390 × 844 and 600 × 880 again.
- **No chapter's opening cuts through the city** on a phone: with `<ChapterOpening land>` it is as much taller as it takes for the towers to stand whole above its lower edge (the Calendar, whose opening is as tall as its words, does the same by a rule of its own).
- To change a building: the lists `CITY` and `CAMPUS` in `src/light/land.ts`.

### Where the pen is

- **It writes near the lower edge of the screen**: it rests 7 % above it, and while the reader scrolls it is about a tenth of the screen above it, at any speed
  (Greg, 2026-12-22: at first it aimed at 72 % and ran after the reader, so that it was half-way up the screen in normal reading and above the
  top of it in a fast scroll). Only a shape, a long way across, or the logo at the end may leave it a little higher.
- It goes *with* the page. What is left of its own movement: it runs on for a moment when the reader stops, it writes the first stroke out of the logo in
  its own time, it writes a shape with care.
- After a jump down the page the ink is simply there.
- Going back up, ink on the screen stays. It is taken back once it has left the screen at the bottom, and written again on the way down.

The numbers are in `src/light/pen.ts` (`EYE`, `SLACK`). Tests check that it rests there, and that at 300 to 8000 px a second it never leaves the lowest third of the screen.

### On a phone

A phone has no margins for the line to run in: beside the words there is hardly more than its own width. For a while it kept to the right edge there,
straight down, for most of every page: "too vertical and too much on the right side … a forced addition" (Greg, 2026-12-23). Now it is drawn there as well:

- **It changes sides between the parts of a page**, in one long swing across the gap or behind a photograph or a card, five to eleven times a page. It stays
  on one side for two or three screens at most (longer only where one thing goes with all of it: down the Calendar's list, where it is the thread between date and event, and beside the five
  truths on About Us, which stand still on the screen while the line passes them with a loop for each). Where two parts follow each other on the same side, it still swings out into the gap and comes back.
- **Beside words it runs along the edge**: 97 on the right, 2.4 on the left (95 to 97.4 where it comes from a swing or a shape; further out the edge of
  the page cuts it; 98.2 only beside a chapter's title). It sways outwards there, the less the nearer the edge is. Through a point in the outer 5 % of the page it runs straight down, never past
  it (unless it comes up to it from below, as it does behind the logo). For a round corner put the points either side of it far apart.
- **On the right it leans into the room that the words leave.** Few lines of text are full. Between two points at the right edge the line finds out how far
  the words reach, at every height, and comes in beside the short ones, in long bows, without a corner where they begin, and never quite as far as it could. It does so by itself
  (`src/light/room.ts`), whatever the words are: they can be changed without a thought for it. On the left there is no such room, since all lines of text begin there: so prefer the left beside
  long lines (a paragraph), the right beside short ones (a heading, a list).
- **A crossing** needs three points: at the edge where the last words end, on the other side (or at about 25, if it comes straight back), and at the edge
  where the next words begin. Place them by the words (`top: calc(100% + 0.75rem)`), and leave a gap of about 12 rem.
- **A window that is wide for its height** (a phone held sideways, half of a laptop's screen: `min-aspect-ratio: 7/10`) has little height for so wide a swing,
  and the turn becomes a sharp point. There it goes less far across (42 instead of 25), or stays on its side, as before the next chapter's title. Such a point is
  `own`, and its `left` in the style says where it is.
- **A scene that sticks to the screen** passes every point of the line while it is there. Put `data-keep` on an empty `<span>` as wide as the scene's words (the
  truths on About), or let the points take turns, one in the outer 6 % and one further in: the line leans only between two that are both at the edge (90 and 97 in turns beside the clock on Plan Your Visit).

### Shapes the line writes

At a few places the line does not tie a loop but writes something, because of what stands beside it (chosen by Greg, 2026-12-22). The strokes are in `src/light/shapes.ts`.

| Page | After, or beside | It writes |
|---|---|---|
| Home | the opening, before "more than just a place to gather on Sundays" | `duet`: two notes under one beam |
| Home | "authentic faith and purposeful living" | `cross` |
| Home | "we are here to walk that path with you", before the two ways to join | `eighth` |
| About Us | what the church believes, before its story | `cross` |
| Plan Your Visit | the second step of the morning (not on phones) | `quarter` |
| Plan Your Visit | the questions ("What is the music like?") | `eighth` (phones: `quarter`) |
| Watch & Listen | "You can sing along" | `clef` |
| Watch & Listen | the messages | `pair` (phones: `eighth`) |
| Sister Churches | "different voices" | `pair` |
| Calendar | the calendar to subscribe to | `half` (not on phones) |

- **Written, not placed.** The line itself runs in, writes the shape and runs on. Pressure does the drawing: a
  hairline where the pen only travels, a full stroke where it writes, pressed right down for the head of a note. Never an icon laid on top.
- **One stroke, with one exception.** In the `duet` the line divides at the top right corner: the beam runs to the left, both notes come down side by side,
  level with each other and in step with the reader's scrolling, and only the right one carries the line on, from its lower right corner. Once on the site is enough: it is the first thing the line writes.
- A shape stands with its middle on the waypoint and is 64 px + 15 % of the page width tall (112 px on the
  smallest phone, at most 280). Leave it that height and a quarter more, free of words on every side. Room given in `svh` runs short in a low window:
  give it a least size too, and look at a phone held sideways (667 × 375) and a low laptop window (1366 × 625).
- **Place a point by the words it has to pass,** not by a share of a box that grows with the window: `calc(100% - var(--gap))`, the height of the menu, the top of the title.
- It is written as soon as enough of it has come up from the lower edge (the `duet` waits for nothing): at the pace of a hand if the
  reader rests, faster if they scroll on, so that it is finished before it has gone far up the screen. Calm motion: it is just there.
- **The cross is Latin, upright and plain,** and means something where it stands. Never more than one on a page, never as a bullet
  or a divider, never at the end of a page: that is where the logo is written.
- **Notes go where there is music or several voices**, and no two on a page are alike. `eighth` and `clef` look best when the line comes from the right; the `duet` needs it to.
- Most turns stay plain curves and loops, or the shapes stop being special. The five loops beside the five truths are a count: leave them. No two loops come out quite the same size.
- After a shape beside words, give the line one more waypoint at the edge, so that it is clear of the next heading. Put it one or two rem lower
  than the foot of the shape, or the line has no room to turn and leaves the page. The foot is 0.65 of the height below the middle: for a note at
  0.9 on a phone that is `8.8vw + 2.3rem`, so the next waypoint goes to `8.8vw + 4rem` below the note's.
- **A bend is round.** The hand trembles on the long ways and is steady where it turns. Give the line room for it: two waypoints less than about 3 rem apart, with a change of direction between them, make a knee.
- Close to the edge (the outer 9 % of the page) the line only wanders outwards, away from the words.

Rules
1. **Everything is complete without motion.** With no JavaScript, or `data-motion="calm"` (Reduce
   Motion, or the reader's own switch in the footer), nothing is hidden, nothing moves, the line is
   simply there. Motion CSS is always scoped to `[data-motion='full']`.
2. Animate `transform`, `opacity` and (for one-off sweeps) `mask-position` only.
3. One idea per screen. If two things move, one of them is wrong. Not every block needs a reveal:
   body text and lists mostly just stand there.
4. Pinned scenes (`position: sticky`) are at most one per page, and must still read as a plain list
   when calm, printed, or on a short screen. A sticky element needs `z-index: 2`.
5. The page turn covers in 0.56 s and lifts in 0.76 s; navigation never waits longer than that.

## 5. Pages

| Chapter | Hour (`sky`) | The moment |
|---|---|---|
| Home | 0.10 → 1 | The logo is written; the sun rises over who we are; the line runs on into the footer |
| Plan Your Visit | 0.16 → | The morning itself: a great clock beside the order of service, the line running through each step |
| About Us | 0.22 → | The five truths, one to a screen, light on the lifting sky; the pastor's quote is the red letter |
| Calendar | 0.26 → | The month, big and usable at once |
| Watch & Listen | 0.02 → | A dark room with one lit screen; daylight arrives at Recent Messages |
| Blog | 0.24 → | The newest post as a poster; the others in quiet rows |
| A blog post | 0.20 → | Its title as large as its longest word allows; then only reading |
| Sister Churches | 0.30 → | Three congregations, one address: their names as posters |

Every chapter but Home ends with `<NextChapter />`, where the line runs on to the next page.

## 6. Do / Don't

- ✅ Use `ChapterOpening`, `NextChapter`, `SplitText`, `ResponsiveImage`, `ExternalLink`, `.button`, `.link`, `.lead`.
- ❌ No new colours, fonts, sizes, shadows, gradients on text, icons as decoration, or carousels.
- ✅ Words that pass over the sunrise get a bank of night behind them: `--bank-stage` (sticky, full motion) or `--bank-calm` (the whole section, calm motion). The Calendar's first words have a thin one of their own in narrow and in low windows, "Your First Sunday" on Plan Your Visit one that moves with the words and, for whoever jumps, a thin one on the stage. Measure: 4.5:1, or 3:1 from 24 px.
- ✅ A night section that follows a morning *sky* is solid ground (`<NextChapter ground />`), so the sky never falls dark behind words still being read.
- ✅ A called-off date is crossed out (`<s>`), muted, never red, and always has the word "Cancelled" beside it: a line alone is silent to a screen reader.
- ✅ Everything prints: reveals live in `@media screen`, and `base.css` puts ink on white. New pinned scenes go in `@media screen` too.
- ✅ "Praise & Worship" on Home is lettering, not type: the logo's own W, a, e and h, and the missing letters drawn with the same brush (`scripts/lettering.mjs` → `TheLettering.vue`). It is written right after the logo. If the title in `src/content` ever changes, Home falls back to the display type; draw the new words in the script first.
- ❌ No script or brush *font* anywhere: beside the real logo every one of them looks like a copy.
- ❌ Never put the line behind body text or across a heading: move the waypoint.
- ❌ No smooth-scroll hijacking, no scroll-jacking, no autoplaying sound or video.
- ❌ No generated or stock pictures of people. Real photographs of the church only.
