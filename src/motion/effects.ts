import { animate } from 'animejs/animation'
import { createTimeline } from 'animejs/timeline'
import { stagger } from 'animejs/utils'
import { spring } from 'animejs/easings/spring'
import { splitText } from 'animejs/text'
import type { Paused, Scan } from './scan'
import { createSequencer } from './sequence'
import {
  DAY_SCALE, DISTANCE, DURATION, EASE, FLEURON, FLEURON_SPRING, SEQUENCE_MAX_WAIT, STAGGER, STEP_OFFSET,
  TRUTH_OVERLAP, WORDS_AFTER, rippleDelay, wordStagger,
} from './timing'

/**
 * The four effects. Each finds its targets inside the sheet by `data-motion` attribute (or the
 * global `.fleuron` class) and hands them to `scan.arm()`, which — in quiet moments, and only
 * for what is still below the screen — runs the effect's `setup` a step at a time (each `yield`
 * ends a step): split the text, build the animation (paused), and last of all hide the element;
 * it returns the `play` that entering the screen will call. So nothing is ever built in a frame
 * the reader is scrolling in, and no step is long enough to hold up the frame after it
 * (ARCHITECTURE §6).
 * Animations are built as timelines: unlike `animate()`, adding to a paused timeline writes
 * nothing to the element, so building can be a step of its own, before the hiding.
 * Only `opacity` and `transform` animate — the timeline's rule and bullet and the RedLetter bar
 * through CSS variables that feed a transform.
 */
export type Effect = (sheet: HTMLElement, scan: Scan) => void

const HIDDEN = { opacity: '0' }
const all = (root: Element, selector: string) => [...root.querySelectorAll<HTMLElement>(selector)]
const parts = (root: Element, name: string) => all(root, `[data-motion-part="${name}"]`)

type Timeline = ReturnType<typeof createTimeline>
const pausedTimeline = () => createTimeline({ autoplay: false, defaults: { ease: EASE.out } })
const sequencer = (scan: Scan) => createSequencer(SEQUENCE_MAX_WAIT, fn => scan.guard(fn))

/** The fleuron's spring is solved once (a few ms), not while arming the first fleuron. */
let fleuronSpring: ReturnType<typeof spring> | undefined

/**
 * The first split, the first timeline and the spring cost several times what later ones do
 * (anime sets itself up, the browser compiles the code). Paid here, each in a quiet moment of its
 * own and on elements that are not in the page, before anything is armed.
 */
export const warmUps: (() => void)[] = [
  // what splitText finds the words with: the browser loads its word-break data on first use
  () => { if (typeof Intl !== 'undefined' && Intl.Segmenter) [...new Intl.Segmenter([], { granularity: 'word' }).segment('a b')] },
  () => {
    const p = document.createElement('p')
    p.textContent = 'a b'
    splitText(p, { words: true, accessible: true }).revert()
  },
  () => { pausedTimeline() },
  () => {
    pausedTimeline().add(document.createElement('p'), { opacity: [0, 1], translateY: [DISTANCE.word, 0], duration: DURATION.word, delay: stagger(1) }, 0)
  },
  () => {
    pausedTimeline().add(document.createElement('p'), { '--rl-bar': [0, 1], duration: DURATION.bar, ease: EASE.draw }, 0)
  },
  () => { fleuronSpring = spring(FLEURON_SPRING) },
]

/**
 * A. Order of service unfolds — the morning plays out step by step (Visit, "Your First Sunday").
 * Every step triggers itself (on a phone the list is taller than the screen), so a step is never
 * played before the reader gets to it; steps on screen together follow each other.
 */
const timeline: Effect = (sheet, scan) => {
  for (const list of all(sheet, '[data-motion="timeline"]')) {
    const follow = sequencer(scan)
    parts(list, 'step').forEach((step, order) => {
      const body = parts(step, 'body')[0]
      if (!body) return
      scan.arm(step, function* () {
        const time = parts(step, 'time')
        const title = parts(step, 'title')
        const text = parts(step, 'text')
        const faded = [...time, ...title, ...text]
        const rise = { opacity: [0, 1], translateY: [DISTANCE.rise, 0], duration: DURATION.text }
        const tl = pausedTimeline()
          .add(body, { '--tl-dot': [0, 1], duration: DURATION.dot }, STEP_OFFSET.dot)
          .add(time, { opacity: [0, 1], translateX: [-DISTANCE.slide, 0], duration: DURATION.time }, STEP_OFFSET.time)
          .add(title, rise, STEP_OFFSET.title)
          // the rule runs the height of the step: it is drawn down toward the next one
          .add(body, { '--tl-rule': [0, 1], duration: DURATION.rule, ease: EASE.draw }, STEP_OFFSET.rule)
          .add(text, rise, STEP_OFFSET.text)
        yield
        scan.set(body, { '--tl-dot': '0', '--tl-rule': '0' })
        for (const el of faded) scan.set(el, HIDDEN)
        return () => follow(order, (delay) => {
          scan.start(tl, [step, body, ...faded], undefined, delay)
          return STAGGER.step
        })
      })
    })
  }
}

/**
 * Word-by-word writing, shared by the truths and RedLetter: add the `words` a sentence was split
 * into (`scan.split()`, a step earlier) to `tl`. Returns how long the writing takes. The words
 * are hidden by `hide()` in the effect's last step and then wait below the screen. Screen readers
 * read the whole sentence throughout (anime keeps a visually hidden copy and hides the word spans
 * from them).
 */
const hide = (words: HTMLElement[]) => { for (const word of words) word.style.opacity = '0' }
function writeWords(tl: Timeline, words: HTMLElement[]): number {
  if (!words.length) return 0
  const gap = wordStagger(words.length)
  tl.add(words, {
    opacity: [0, 1],
    translateY: [DISTANCE.word, 0],
    duration: DURATION.word,
    delay: stagger(gap),
  }, WORDS_AFTER)
  return gap * (words.length - 1) + DURATION.word
}

/** B1. The Five Truths are written in, one after another (About). */
const truths: Effect = (sheet, scan) => {
  for (const list of all(sheet, '[data-motion="truths"]')) {
    const follow = sequencer(scan)
    parts(list, 'item').forEach((item, order) => {
      const numeral = parts(item, 'numeral')[0]
      const text = parts(item, 'text')[0]
      if (!numeral || !text) return
      scan.arm(item, function* () {
        const words = scan.split(text)
        yield
        const tl = pausedTimeline()
          .add(numeral, { opacity: [0, 1], translateY: [DISTANCE.rise, 0], duration: DURATION.numeral }, 0)
        const writing = writeWords(tl, words)
        yield
        scan.set(numeral, HIDDEN)
        hide(words)
        return () => follow(order, (delay) => {
          scan.start(tl, [item, numeral], () => scan.unsplit(text), delay)
          // the next truth begins when part of this sentence has been written
          return WORDS_AFTER + writing * TRUTH_OVERLAP
        })
      })
    })
  }
}

/** B2. RedLetter: the rubric bar is drawn down and the quote is written in (Home, About, Watch). */
const redLetter: Effect = (sheet, scan) => {
  for (const figure of all(sheet, '[data-motion="red-letter"]')) {
    const text = parts(figure, 'text')[0]
    if (!text) continue
    scan.arm(figure, function* () {
      const cite = parts(figure, 'cite')[0]
      const words = scan.split(text)
      yield
      const tl = pausedTimeline()
        .add(figure, { '--rl-bar': [0, 1], duration: DURATION.bar, ease: EASE.draw }, 0)
      const writing = writeWords(tl, words)
      if (cite) tl.add(cite, { opacity: [0, 1], duration: DURATION.cite }, WORDS_AFTER + writing * TRUTH_OVERLAP)
      yield
      scan.set(figure, { '--rl-bar': '0' })
      if (cite) scan.set(cite, HIDDEN)
      hide(words)
      return () => scan.start(tl, cite ? [figure, cite] : [figure], () => scan.unsplit(text))
    })
  }
}

/**
 * C. Red-letter days ripple (Calendar): when the month shown changes, the days that have events
 * light up in date order. The one effect that runs on screen — it answers the reader's own click.
 */
const month: Effect = (sheet, scan) => {
  for (const table of all(sheet, '[data-motion="month"]')) {
    const body = (table as HTMLTableElement).tBodies[0]
    if (!body) continue
    type Ripple = { animation: Paused; els: HTMLElement[] }
    /** The ripple that is waiting (while armed) or playing. */
    let current: Ripple | null = null
    let armed = false

    /** Hide the numeral and the event list of every day that has events; build their ripple. */
    const build = (): Ripple | null => {
      const index = new Map<HTMLElement, number>()
      for (const cell of all(body, 'td')) {
        if (!cell.querySelector(':scope > ul')) continue
        const row = (cell.parentElement as HTMLTableRowElement).sectionRowIndex
        const i = row * 7 + (cell as HTMLTableCellElement).cellIndex
        for (const child of cell.children) index.set(child as HTMLElement, i)
      }
      const els = [...index.keys()]
      if (!els.length) return null
      const cells = [...index.values()]
      const first = Math.min(...cells)
      const last = Math.max(...cells)
      for (const el of els) scan.set(el, HIDDEN) // before paint; anime takes over from here
      const animation = animate(els, {
        autoplay: false,
        opacity: [0, 1],
        scale: [DAY_SCALE, 1],
        duration: DURATION.day,
        ease: EASE.out,
        delay: (el: unknown) => rippleDelay(index.get(el as HTMLElement) ?? first, first, last),
      })
      return { animation, els }
    }
    const start = (ripple: Ripple, also: HTMLElement[] = []) => {
      scan.start(ripple.animation, [...ripple.els, ...also], () => { if (current === ripple) current = null })
    }

    // Still below the screen when its turn comes: armed like the others. In view: left alone.
    // (`animate()` hides as it builds, so this is a single step.)
    scan.arm(table, function* () {
      armed = true
      current = build()
      return () => {
        armed = false
        if (current) start(current, [table])
        else scan.clean([table])
      }
    })

    // The month changed (Vue re-rendered the rows). This runs before the browser paints, so
    // hiding the new days here cannot flash.
    const observer = new MutationObserver(() => scan.guard(() => {
      if (current) {
        scan.stop(current.animation)
        scan.clean(current.els)
      }
      current = build()
      if (current && !armed) start(current)
    }))
    observer.observe(body, { childList: true, subtree: true, characterData: true })
    scan.onDispose(() => observer.disconnect())
  }
}

/**
 * D. Fleurons bloom: the ornament turns and settles as it comes into view. An ornament marked
 * `data-motion="still"` (the cross in JoinUs) only fades and settles — a cross never tilts.
 */
const fleurons: Effect = (sheet, scan) => {
  for (const el of all(sheet, '.fleuron')) {
    scan.arm(el, function* () {
      // A timeline, so the ornament waits hidden but not yet turned: its box on screen — which
      // decides when it plays — stays where the glyph is (rotated, a full-width block reaches
      // ~100 px above its glyph, and the bloom would be over before the reader saw it).
      const tl = createTimeline({ autoplay: false }).add(el, {
        opacity: { from: 0, to: 1, duration: DURATION.fleuronFade, ease: EASE.out },
        ...(el.dataset.motion === 'still' ? {} : { rotate: [FLEURON.rotate, 0] }),
        scale: [FLEURON.scale, 1],
        ease: (fleuronSpring ??= spring(FLEURON_SPRING)),
      }, 0)
      yield
      scan.set(el, HIDDEN)
      return () => scan.start(tl, [el])
    })
  }
}

export const effects: Effect[] = [timeline, truths, redLetter, month, fleurons]
