# ADR 0009: The same light on old machines

- **Status:** accepted for building, 2026-12-22 (branch `feature/line-shapes`)
- Adds to [0007](0007-first-light.md); how it works is in [ARCHITECTURE.md §4](../ARCHITECTURE.md)

## Need

Greg asked for the animation to be much faster "while completely preserving quality", seamless even on older hardware, so that
as many people as possible can see it. If that could not be done, the animation might adapt to the power of the browser.

## What was slow

Measured on a 2019 Intel laptop (Chrome, also with the processor slowed six times and without a graphics chip; Safari's engine; Firefox):

- **The line's canvases were as wide as the page.** For every bit of new ink all of one was copied to the screen: the largest cost
  without a graphics chip, and 108 MB on a large screen.
- **The sky worked everything out again for every pixel**, though clouds and hills never change and colours depend on the hour alone.
- **Safari kept many copies of the whole page** as graphics layers: over 1 GB while scrolling on a phone-sized window, with a freeze of half a second on
  the way. The reasons were small rules in the CSS (a negative `z-index`, `will-change` on everything waiting to appear).

## Decision

1. **Cheaper, not simpler.** Everyone gets the same line, brush, words and page turn. The line is drawn on small sheets, the noise of the
   sky is painted once, what depends on the hour is worked out once per paint, and the CSS no longer makes layers nobody needs.
2. **Only the sky adapts**, because it is soft and nobody sees fewer pixels in it. It hears how long frames take and what a paint costs on
   this chip, and steps down only if that helps. It does not ask what device it is: names say little about age, load or battery.
3. **The page never waits for the light.** Shaders are compiled while the page goes on; the page turn is a chunk of its own, and until it is there pages simply change.

Results, before → after, in the same scroll through Home. Measured in turns and in both orders on 2026-12-23, two to seven times each, while the Mac
had other work to do as well: the average, and in brackets the lowest and the highest run.

| | Before | After |
|---|---|---|
| A sharp laptop screen, processor slowed four times | 60 frames a second | 60 |
| A laptop, processor slowed six times | 52 (46–59) | 51 (46–60) |
| The same without a graphics chip | 26 (20–32) | 48 (39–57) |
| The page turn without a graphics chip | 9 (8–11) | 47 (45–51) |
| A large sharp screen (2560 × 1300, twice as dense), processor slowed four times | 52 (51–54) | 59 (59–60) |
| Safari's engine | 54 (53–55) | 60 |
| Safari's engine: memory of the page / of its graphics | 721 / 711 MB | 184 / 137 MB |
| The same in a phone-sized window (2026-12-22) | 705 / 454 MB | 259 / 204 MB |
| Canvases of the line on a large screen | 108 MB | 6 MB |

So the gain is where pictures hold things up: no graphics chip, many pixels, Safari. Where only the processor is slow both versions are equally smooth:
there the browser's own work on a moving page (style, layout, paint) is the larger part, and the script is lighter by no more than an eighth.

The line was compared pixel by pixel on every page and is the same. The hills moved by a few pixels on purpose: each machine used to have its own.
(On the day after, the line got rounder bends and, on phones, a way that stays on the page. That was for its looks, not for speed; DESIGN.md §4.)

## Alternatives considered

Three ways of drawing the line were built and measured side by side; the sheets won because they were as smooth, by far the smallest in memory
and in code, and gave exactly the ink there was before:

- **One WebGL canvas, a little taller than the window.** As smooth, and it copes a little better without a graphics chip. But machines without WebGL need a second way
  of drawing, it holds 54 MB on a large screen where the sheets hold 6, and it fills the chunk to the last byte by itself.
- **A fixed grid of small canvases, used again and again.** As smooth, 14 MB, more to keep track of.

Not built:

- **The line on a worker** (`OffscreenCanvas`): drawing it takes about a millisecond a frame, so there was nothing to win.
- **A lighter version for "slow" devices** (no bristles, no clouds): exactly what people with old machines would have missed.
- **A library**: none does this in less than several times the size.

## Consequences

- The light chunk is full (11.9 of 12 KB, and 1.3 KB for the page turn). Something new has to replace something.
- The CSS now has rules that look needless and are not ("Layers" in ARCHITECTURE.md §4). Check Safari's engine after changing them.
- Speed is only half known: no old iPhone, no cheap Android phone has shown it yet (PLAN.md).
