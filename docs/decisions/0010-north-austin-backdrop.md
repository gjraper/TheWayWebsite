# ADR 0010: North Austin on the horizon

- **Status:** proposed, 2026-12-22 (branch `feature/austin-backdrop`). **Greg chooses** between A, B and C
- Changes one of the three ideas of [0007](0007-first-light.md): what lies under the sky

## Need

Greg likes the light of the website, above all the red-orange of the sun, but the hills under it could be anywhere. They asked for elements of the
real place, looking south from North Austin: the skyline far away, a great deal of green, low houses and office buildings; and later for the
tower of the university and the new towers of West Campus beside it, as something for people who know the town, not as the subject of the picture.

## The three

| | What lies under the sky |
|---|---|
| **A** | The hills, as on `develop` |
| **B** | Downtown on the horizon, the hill country behind it in the west, and before it tree tops with flat roofs and small houses in them |
| **C** | B, and to the right of downtown (west of it, for someone looking south) the UT Tower and West Campus, about half as high as downtown |

A switch at the lower edge of the page changes between them (also the keys A, B, C, or `?backdrop=c` in the address). It is only for choosing.

## How it is made (`src/light/land.ts`)

- **It never moves; only the hour does.** So it is painted once, finely, into two pictures that hold facts instead of colours: how much light a place catches, what it
  is made of, how much air lies before it, where a lamp is and when it goes out. When the hour has moved those become colours, with two look-ups a pixel.
- **Painted a row at a time**, one a frame, from the horizon to the viewer: nothing waits for it, and it fades in when it is whole. The hills stay until then, and if it
  never comes (its file or its graphics context is lost) they are simply what is there.
- **The glow is as strong as with the hills.** The plain ends a little higher than the hills did and would hide the strongest strip of the glow. So the whole sky rises
  with it, by 2 % of the window, while the land fades in (`hills` in `sky.ts`). With A nothing of that happens: its picture stays as it is on `develop`.
- While a page turns nothing of it is built, but it takes on the hour of the new page together with the sky.
- Its canvas is the lowest third of the window, as sharp as the screen; the sky above it is painted in fewer pixels, as before.
- **Downtown is a list of buildings** (row, left edge, width, height, tone), measured on a photograph taken from the north. The tower is seven steps: hall, foot, shaft, deck, clocks, belfry, cap.
- Chance comes from JavaScript as a picture, so that the same trees and houses stand there on every machine.
- `land.ts` is a chunk of its own, 4.2 KB (loaded only for B and C). On a slow machine `pace.ts` lowers its detail together with the sky's.

Two independent checks (2026-12-23) found that B and C kept the old page's hour for ¾ s after a page turn, and that with them everything moved twice as fast as with A.
Both are cured; whoever compared the three before that day has seen B and C too quick.

## If it is B or C

1. Remove the switch (`src/light/ab.ts`) and what `index.ts` does for it: the chosen one is simply there. Keep the hills as what is there before it, or instead of it. The sky can then stand at its new height from the start.
2. Bring the light back under 12 KB (`scripts/check-dist.mjs` allows 14 on this branch; the switch alone is about 0.9).
3. **Phones.** The rule in `HomePage.vue` that lifts the words above the city then holds without `[data-land]` (now the words jump on a slow connection when the light arrives), and
   only in windows of 800 px and higher. In lower ones, as on every iPhone between Safari's bars (390 × 664), "Next service" stands in front of the skyline: easy to read, but it hides
   the city. Try a lower horizon there (`FAR` in `land.ts`).
4. The sky is still worked out behind the land, a fifth of every paint: leave that part out.
5. Tests for `outline`, `chance` and `landOf` (they are pure), like those for the hills.
6. Measure speed and the contrast of all pages again, and look at it on a real phone.
7. DESIGN.md §1 and §4, ARCHITECTURE.md §4 and the share picture (`og:image`) show the hills: change them.

If it is A: delete the branch; nothing of it is on `develop`.
