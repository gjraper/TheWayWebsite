/**
 * Every duration, delay, distance and easing of the motion layer, plus the small pure decisions
 * it makes (unit-tested in tests/motion.test.ts). No anime.js and no DOM in here.
 *
 * Feel: reverent, calm, bookish — ease-out, 380–900 ms per element, distances ≤ 12 px, nothing
 * bouncy except the fleuron's soft spring.
 */

/** anime.js ease names. */
export const EASE = {
  /** Default: things settle into place. */
  out: 'outCubic',
  /** Rules and bars being drawn: an even stroke of the pen. */
  draw: 'inOutSine',
} as const

/** Milliseconds per element. */
export const DURATION = {
  /** Timeline: rubric bullet. */
  dot: 420,
  /** Timeline: gilt rule down to the next step. */
  rule: 640,
  /** Timeline: time label from the margin. */
  time: 520,
  /** Timeline: title and text. */
  text: 620,
  /** Truths: gilt numeral. */
  numeral: 600,
  /** Red letters: one word. */
  word: 520,
  /** RedLetter: rubric bar. */
  bar: 800,
  /** RedLetter: citation line. */
  cite: 600,
  /** Calendar: one red-letter day. */
  day: 380,
  /** Fleuron: fade (the turn itself is timed by FLEURON_SPRING). */
  fleuronFade: 420,
} as const

/** Milliseconds between elements. */
export const STAGGER = {
  /** Timeline: one step of the morning after another. */
  step: 220,
  /** Red letters: one word after another. */
  word: 45,
  /** Calendar: per grid cell. */
  cell: 28,
} as const

/** Timeline: when each part of a step starts, relative to the step's bullet. */
export const STEP_OFFSET = { dot: 0, time: 70, title: 140, rule: 180, text: 230 } as const

/** Red letters: the words start this long after their numeral / bar. */
export const WORDS_AFTER = 120
/** A sentence is written in at most this long, however many words it has. */
export const SENTENCE_MAX = 900
/** The next truth starts when this share of the previous sentence has been written. */
export const TRUTH_OVERLAP = 0.45

/**
 * Steps and truths follow each other, but one that is already on screen never stays hidden
 * longer than this: when the queue backs up, the gaps are squeezed (see ./sequence.ts).
 */
export const SEQUENCE_MAX_WAIT = 400

/** Pixels (≤ 12). */
export const DISTANCE = { rise: 8, slide: 10, word: 4 } as const

/** Calendar: scale a day starts from; the whole ripple (last day finished) takes at most RIPPLE_MAX. */
export const DAY_SCALE = 0.9
export const RIPPLE_MAX = 700

/** Fleuron: starting pose and the soft spring it settles with. */
export const FLEURON = { rotate: -20, scale: 0.8 } as const
export const FLEURON_SPRING = { bounce: 0.12, duration: 700 } as const

/** An element starts playing once its top edge is this far above the bottom of the screen… */
export const ENTER_INSET = 72
/** …but never more than this share of the screen's height (short phones in landscape). */
export const ENTER_INSET_SHARE = 0.12

/**
 * May an element be "armed" (given a hidden initial state)? Only if it is entirely below the
 * screen right now — anything on screen or above is left exactly as rendered.
 */
export function isBelowFold(top: number, viewportHeight: number): boolean {
  return top >= viewportHeight
}

/**
 * How far above the bottom of the screen an element's top must be before it plays. Normally
 * ENTER_INSET, but an element near the very end of the page could never get that far, and would
 * stay hidden — so the inset shrinks to what the page can actually scroll to (leaving 1 px).
 */
export function enterInset(topInDocument: number, documentHeight: number, viewportHeight: number): number {
  const wanted = Math.min(ENTER_INSET, viewportHeight * ENTER_INSET_SHARE)
  const reachable = documentHeight - topInDocument - 1
  return Math.max(0, Math.floor(Math.min(wanted, reachable)))
}

/** Delay between words so a sentence of `count` words never takes longer than SENTENCE_MAX. */
export function wordStagger(count: number): number {
  if (count <= 1) return 0
  return Math.min(STAGGER.word, (SENTENCE_MAX - DURATION.word) / (count - 1))
}

/**
 * Calendar ripple: delay of the day in grid cell `index` (row × 7 + column), when the first and
 * last days that have events are in cells `first` and `last`. STAGGER.cell per cell, slowed down
 * evenly when that would take the whole ripple past RIPPLE_MAX.
 */
export function rippleDelay(index: number, first: number, last: number): number {
  const span = last - first
  if (span <= 0) return 0
  const perCell = Math.min(STAGGER.cell, (RIPPLE_MAX - DURATION.day) / span)
  return Math.round(Math.min(Math.max(index - first, 0), span) * perCell)
}
