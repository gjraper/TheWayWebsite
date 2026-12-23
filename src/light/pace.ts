/**
 * How finely, and how often, the sky is painted on this machine. Pure: it only hears how long the
 * frames take and what a paint costs, so it can be tried out on any machine one can think of
 * (tests/light.test.ts).
 */

/** From the best to the least. `scale`: pixels of sky for one of the page; `every`: ms between two paints while the hour moves. */
export const LEVELS = [
  { scale: 0.7, every: 30 }, // every second frame: the hour moves far too slowly for anyone to see it
  { scale: 0.5, every: 30 },
  { scale: 0.35, every: 45 },
  { scale: 0.25, every: 90 },
] as const

/** A paint that takes the chip less than this (ms) is never why frames are late; one that takes longer than there is until the next is not worth trying. */
const CHEAP = 8
const HOPELESS = 30

export interface Pace {
  /** Index into LEVELS. */
  readonly level: number
  /** A frame took `ms`. */
  frame(ms: number): void
  /** Worth asking the graphics chip what a paint takes: it has never said, or frames are late although it said "not much". */
  readonly unsure: boolean
  /** It has answered: one paint at this level takes `ms`, at most. */
  cost(ms: number): void
  /** Something else keeps the machine busy (a page is loading or turning): do not judge the next `ms`. */
  excuse(ms: number): void
}

/**
 * A late frame now and then is a hiccup. When they keep coming, and the sky is not cheap here, it takes a
 * step down (two, if it is far too much). If that does not help, the sky was not the reason: it goes back up,
 * and that is how this display ticks (30 times a second in a phone that saves power). And when all has been
 * well for some time, it tries a step up again, or asks the chip once more if it said that this could not be.
 */
export function createPace(start = 0): Pace {
  let level = start
  /** The frame to be expected here, in ms: the best average so far. */
  let beat = 1000 / 60
  /** Late frames, less a fifth of those on time. */
  let debt = 0
  /** For how long nothing has gone wrong, and how long that must be before a step up is tried, ms. */
  let well = 0
  let patience = 20_000
  let deaf = 0
  /** Since the last step: how many frames, and the average of the latest. */
  let n = 0
  let mean = beat
  /** The step on trial: the level it left, and the average frame there. */
  let trial: { from: number; mean: number } | null = null
  /** What a paint costs per level. NaN until the chip has said: then nothing is known to be cheap, and nothing to be hopeless. */
  let price = NaN
  let unsure = true
  const costs = (l: number) => price * LEVELS[l]!.scale ** 2

  const settle = () => { trial = null; debt = n = well = 0 }
  function step(to: number) {
    const from = level, was = mean
    settle()
    level = Math.min(LEVELS.length - 1, to)
    if (level !== from) trial = { from, mean: was }
  }
  function undo() {
    level = trial!.from
    deaf = patience
    patience = Math.min(300_000, patience * 3)
    settle()
  }

  return {
    get level() { return level },
    get unsure() { return unsure },
    excuse(ms) { deaf = Math.max(deaf, ms); debt = n = 0 },
    cost(ms) {
      unsure = false
      price = ms / LEVELS[level]!.scale ** 2
      let best = costs(start) < CHEAP ? start : level
      while (best < LEVELS.length - 1 && costs(best) > HOPELESS) best++
      if (best !== level) { level = best; settle() }
    },
    frame(ms) {
      if (deaf > 0) { deaf -= ms; return }
      const late = ms > Math.max(21, beat * 1.4)
      debt = Math.max(0, debt + (late ? 1 : -0.2))
      well = debt > 2 ? 0 : well + ms
      mean += (ms - mean) / Math.min(++n, 12)
      if (n >= 12) beat = Math.min(beat, mean)
      if (trial && level < trial.from) { // up: can it hold that?
        if (debt >= 4) undo()
        else if (well > 2500) settle()
      } else if (trial && mean > trial.mean * 0.85) { // down: does it help?
        if (n >= 24) { beat = mean; undo() }
      } else if (debt >= 5) {
        if (costs(level) < CHEAP) { debt = 0; unsure = true }
        else step(level + (mean > beat * 2.4 && !(costs(Math.min(level + 1, LEVELS.length - 1)) < CHEAP) ? 2 : 1))
      } else if (trial) {
        if (n >= 24) settle()
      } else if (level > start && well > patience) {
        if (costs(level - 1) > HOPELESS) { well = 0; unsure = true } // so it said, but it may have been busy with something else
        else step(level - 1)
      }
    },
  }
}
