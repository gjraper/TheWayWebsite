# ADR 0010: North Austin on the horizon

- **Status:** Accepted: version C (Greg, 2026-12-23). Version B is kept, one word away: see "Going back to B"
- Changes one of the three ideas of [0007](0007-first-light.md): what lies under the sky

## Need

Greg likes the light of the website, above all the red-orange of the sun, but the hills under it could be anywhere. They asked for elements of the
real place, looking south from North Austin: the skyline far away, a great deal of green, low houses and office buildings; and later for the
tower of the university and the new towers of West Campus beside it, as something for people who know the town, not as the subject of the picture.

## The three that were tried

| | What lies under the sky |
|---|---|
| **A** | Three ranges of hills, as before |
| **B** | Downtown on the horizon, the hill country behind it in the west, and before it tree tops with flat roofs and small houses in them |
| **C** | B, and to the right of downtown (west of it, for someone looking south) the UT Tower and West Campus, about half as high as downtown |

Greg compared them on the running site and chose C, with one wish: at night the tower should have a little orange, as when the university has won a game.

## How it is made (`src/light/land.ts`)

- **It never moves; only the hour does.** So it is painted once, finely, into two pictures that hold facts instead of colours: how much light a place catches, what it
  is made of, how much air lies before it, where a lamp is and when it goes out. When the hour has moved those become colours, with three look-ups a pixel.
- **Painted a row at a time**, one a frame, from the horizon to the viewer: nothing waits for it, and it fades in when it is whole.
- **The hills are gone.** Below the horizon the sky paints a plain in the colours the land has on the whole, and works out no sky there. That plain is there before the land, or
  instead of it (its file or its graphics context is lost). The gradient of the style sheet ends at the same height, so nothing jumps while one takes over from the other.
- **The glow is as strong as with the hills.** The land reaches a little higher than they did and would hide the strongest strip of it, so the sky stands higher by 2 % of its height.
- **Its hour is always the one that is painted on the sky.** While a page turns nothing of it is built; it only takes on the hour of the new page. Where the living sky is lost, the land goes with it:
  by day it would stand under the night of the gradient, and words that are dark by then could not be read.
- Its canvas is the lowest third of the sky, with up to two pixels for one of the page; the sky above it is painted in fewer, as before.
- **Downtown is a list of buildings** (row, left edge, width, height, tone), measured on a photograph taken from the north. The tower is eight boxes: hall, foot, shaft, deck, clocks, the foot of the belfry, the belfry, its cap.
- Chance comes from JavaScript as a picture, so that the same trees and houses stand there on every machine.
- `land.ts` is a chunk of its own, 4.3 KB. On a slow machine `pace.ts` lowers its detail together with the sky's.

## The tower at night

The university has rules for it. On an ordinary night the tower is white; after a football game that was won in the regular season the shaft stays white and the top is
orange; all orange is for championships and other great days ([lighting configurations](https://tower.utexas.edu/lighting-configurations/);
[an example](https://tower.utexas.edu/2022/10/08/light-the-tower-texas-wins-red-river-showdown/)). Ours shows the second: a softly white shaft, and the top, from the deck up, in burnt
orange. It is a good night, not the news: it does not follow the team's results. On a laptop the orange is about six pixels wide; it goes out between `day` 0.2 and 0.4.

## On phones

The city used to stand behind "Next service" and the address wherever the window was low, as on every iPhone between Safari's bars (390 × 664). Now it stands in the gap between the
address and the first button: `--words` in `tokens.css` says how far down that gap is, and where the horizon would lie higher, the sky is painted that much higher than the
window. In exchange the words of the first screen stand a little closer together there, and on phones narrower than 389 px "Sundays · nine o'clock in the morning." is set a
touch smaller, so that it stays on one line. In no window is less of the first button on the first screen than before (in two of two hundred a single pixel), in low ones more: at 360 × 616 nearly all of it instead of a quarter.

So it is in every narrow window (under `48rem`), but not in one that is low as well, such as a phone held sideways: there the first screen is as it was. The towers grow with the width, so in the
wider ones the gap grows too, as far as the window has height to spare (`--roofs`). In one that is wide for its height (720 × 789, 767 × 900), and on a 320 px screen, where the address takes two lines, the highest roofs still reach up to the address. So they do on screens of up to 359 px as long as a special service is announced in two lines.

The other chapters showed the same city, but on phones their opening ended in the middle of its towers, and on About Us those stood on the blue sky of the photograph. The openings of Plan Your
Visit, About Us, the Calendar and Sister Churches are now as much taller there as it takes for the whole city to stand above their lower edge. And on the Calendar the first words stand before the brightest
strip of the sky, now that it lies lower: in narrow and in low windows a thin bank of night lies behind them (contrast 5.1 at the least, instead of 2.7).

## Going back to B

`WITH_CAMPUS = false` in `src/light/land.ts`. Nothing else has to be changed: the tower, its lights and West Campus are gone, and downtown takes their room.
The state in which all three could be compared, with the hills and the switch between them, has the tag `backdrops-a-b-c`.

## What else was considered

Keeping the hills for the moment before the land is there, or for a browser in which it never comes: two horizons at different heights, a visible change from one to the
other, and more code in a file that is full (`light-*.js`, 12 KB). A plain does the same and is never noticed.
