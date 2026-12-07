import { onScroll } from 'animejs/events'
import { splitText } from 'animejs/text'
import { depthSeen, resetDepth, whenQuiet } from './quiet'
import { enterInset, isBelowFold } from './timing'

/** What anime's animate() and createTimeline() both return, as far as this file cares. */
export interface Playing {
  cancel(): unknown
  then(callback: () => void): unknown
}
/** An animation built ahead of time (`autoplay: false`) that `Scan.start()` sets going. */
export interface Paused extends Playing {
  play(): unknown
}

/**
 * How an effect arms one element: a generator that does a little work, `yield`s, does a little
 * more… and finally returns `play`. Each step runs in a quiet moment of its own, so no single job
 * is long enough to cost a frame if the reader starts scrolling just then. Rules for the steps:
 * nothing may be hidden (and no transform written) before the last one — until then the element
 * must look exactly as rendered, because the reader may get to it first, in which case the steps
 * so far are undone and it is left alone.
 */
export type Setup = () => Generator<void, () => void, void>
interface Job {
  trigger: HTMLElement
  setup: Setup
  steps?: ReturnType<Setup>
  /** What this job has written so far, in case it has to be abandoned. */
  touched: HTMLElement[]
  splits: HTMLElement[]
}

type Observer = ReturnType<typeof onScroll>
type Splitter = ReturnType<typeof splitText>

/** Inline styles the motion layer may write; removed again once an element has played. */
const OWN_STYLES = ['will-change', 'opacity', 'transform', '--tl-dot', '--tl-rule', '--rl-bar']

/**
 * An armed element waits on a compositor layer of its own. Without it every frame of its
 * animation re-rasterised the large page tiles underneath (at 1440 px × DPR 2 that backed the GPU
 * up and dropped a frame); with it only the small layer is redrawn. The layer is made while the
 * element is still below the screen and given up, in a quiet moment, after it has played.
 */
const LAYER = { 'will-change': 'transform, opacity' }

/** Elements that have already been dealt with (armed, or found on screen) are never armed again. */
const seen = new WeakSet<Element>()

/** Put an element back exactly as Vue rendered it. */
function clean(el: HTMLElement): void {
  for (const name of OWN_STYLES) el.style.removeProperty(name)
  if (!el.getAttribute('style')) el.removeAttribute('style')
}

/**
 * One scan of one page. It remembers everything the effects do to the page — hidden initial
 * states, scroll observers, animations, split text — so `dispose()` can undo all of it at once:
 * the page is then byte-for-byte what Vue rendered.
 *
 * Nothing heavy ever happens in a frame the reader is scrolling in: elements are armed (split,
 * their animation built, hidden) one small step at a time in quiet moments (./quiet.ts), entering
 * the screen only presses play, and tidying up afterwards waits for a quiet moment again. An
 * element the reader reaches before it was fully armed is simply left as rendered.
 */
export class Scan {
  private touched = new Set<HTMLElement>()
  private observers = new Set<Observer>()
  private playing = new Set<Playing>()
  private splits = new Map<HTMLElement, { splitter: Splitter; original: Node[] }>()
  private disposers: (() => void)[] = []
  /** Elements waiting to be armed (nearest the top of the page first) and tidying-up jobs. */
  private arming: Job[] = []
  /** The job whose step is running right now (so `set()` and `split()` can note what it did). */
  private current: Job | null = null
  private chores: (() => void)[] = []
  private unsorted = false
  private cancelQuiet: (() => void) | null = null
  private timers = new Set<number>()
  private frame = 0
  private disposed = false

  constructor() {
    resetDepth()
    // anime re-measures its scroll observers when the page changes size, but not when only the
    // window's height does (rotating a phone) — an armed element could then be on screen unseen.
    const onResize = () => {
      cancelAnimationFrame(this.frame)
      this.frame = requestAnimationFrame(() => {
        const [first] = this.observers
        first?.container.refresh()
      })
    }
    window.addEventListener('resize', onResize)
    this.onDispose(() => {
      window.removeEventListener('resize', onResize)
      cancelAnimationFrame(this.frame)
    })
  }

  onDispose(fn: () => void): void {
    this.disposers.push(fn)
  }

  /** Write inline styles (the hidden initial state) and remember the element. */
  set(el: HTMLElement, styles: Record<string, string>): void {
    this.touched.add(el)
    this.current?.touched.push(el)
    for (const [name, value] of Object.entries(styles)) el.style.setProperty(name, value)
  }

  /** Remove everything `set()` or an animation wrote on these elements. */
  clean(els: Iterable<HTMLElement>): void {
    for (const el of els) {
      this.touched.delete(el)
      clean(el)
    }
  }

  /**
   * Arm an effect — later, in quiet moments, and only if `trigger` is then still entirely below
   * the screen. `setup` (see `Setup`) builds the element's (paused) animation and, in its last
   * step, gives it its hidden state; it returns `play`, which is called once, the first time
   * `trigger` scrolls into view. Anything on screen or above when its turn comes — or that the
   * reader has already scrolled past on this page — stays as rendered, for good.
   */
  arm(trigger: HTMLElement, setup: Setup): void {
    if (this.disposed || seen.has(trigger)) return
    this.arming.push({ trigger, setup, touched: [], splits: [] })
    this.unsorted = true
    this.schedule()
  }

  /** A job that has nothing to do with any element (warming up anime), before any arming. */
  prepare(job: () => void): void {
    this.chore(job)
  }

  /** Run the next step of the job at the head of the queue; drop the job when it is finished. */
  private step(job: Job): void {
    if (!job.steps && seen.has(job.trigger)) {
      this.arming.shift()
      return
    }
    seen.add(job.trigger)
    // Below the screen now — and below everything the reader has had on screen so far: an
    // element they have already seen as rendered is not hidden behind their back. Checked before
    // every step: the reader may have got here since the last one.
    const { trigger } = job
    const top = trigger.getBoundingClientRect().top
    if (!isBelowFold(top, window.innerHeight) || top + window.scrollY < depthSeen()) {
      this.arming.shift()
      for (const el of job.splits) this.unsplit(el)
      this.clean(job.touched)
      return
    }
    this.current = job
    let result: IteratorResult<void, () => void>
    try {
      result = (job.steps ??= job.setup()).next()
    } finally {
      this.current = null
    }
    if (!result.done) return
    this.arming.shift()
    const play = result.value
    this.set(trigger, LAYER)
    // The trigger is measured by its box on screen, which a transform would move (a rotated
    // full-width block reaches far above its glyph) — it waits hidden by opacity alone.
    trigger.style.removeProperty('transform')
    const observer: Observer = onScroll({
      target: trigger,
      // "container target": play when the trigger's top is `inset` px above the screen's bottom
      enter: () => {
        const top = trigger.getBoundingClientRect().top + window.scrollY
        return `end-=${enterInset(top, document.documentElement.scrollHeight, window.innerHeight)} start`
      },
      onEnter: () => {
        this.observers.delete(observer)
        observer.revert()
        this.guard(play)
      },
    })
    this.observers.add(observer)
  }

  /** Tidying up (DOM work after an animation): done in a quiet moment, before any more arming. */
  private chore(job: () => void): void {
    if (this.disposed) return
    this.chores.push(job)
    this.schedule()
  }

  /** One small job per quiet moment — never while the reader scrolls or an animation is playing. */
  private schedule(): void {
    if (this.cancelQuiet || this.disposed || !(this.chores.length || this.arming.length)) return
    this.cancelQuiet = whenQuiet(() => {
      this.cancelQuiet = null
      if (this.disposed) return
      const chore = this.chores.shift()
      if (chore) {
        this.guard(chore)
      } else {
        if (this.unsorted) {
          // what the reader will reach first is armed first (document order; no layout needed)
          this.arming.sort((a, b) => (a.trigger.compareDocumentPosition(b.trigger) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))
          this.unsorted = false
        }
        const [next] = this.arming
        if (next) this.guard(() => this.step(next))
      }
      this.schedule()
    }, () => this.playing.size > 0)
  }

  /**
   * Follow an animation that is already running: when it completes, its elements go back to their
   * rendered state (in a quiet moment — until then they simply keep their final values).
   */
  play(animation: Playing, els: Iterable<HTMLElement>, done?: () => void): void {
    this.playing.add(animation)
    animation.then(() => {
      if (!this.playing.delete(animation)) return
      this.chore(() => {
        this.clean(els)
        done?.()
      })
    })
  }

  /**
   * Set a prepared (paused) animation going, `delay` ms from now, and follow it like `play()`.
   * Nothing is built here, so it is cheap enough to run inside a scroll frame.
   */
  start(animation: Paused, els: Iterable<HTMLElement>, done?: () => void, delay = 0): void {
    this.play(animation, els, done)
    if (delay <= 0) {
      animation.play()
      return
    }
    const timer = window.setTimeout(() => {
      this.timers.delete(timer)
      if (!this.disposed) animation.play()
    }, delay)
    this.timers.add(timer)
  }

  /** Cancel an animation, prepared or running (the calendar, when the month changes again). */
  stop(animation: Playing): void {
    this.playing.delete(animation)
    animation.cancel()
  }

  /**
   * Split an element's text into word <span>s. Screen readers keep reading the sentence whole
   * (anime adds a visually hidden copy and hides the word spans from them).
   */
  split(el: HTMLElement): HTMLElement[] {
    const original = [...el.childNodes]
    const splitter = splitText(el, { words: true, accessible: true })
    this.splits.set(el, { splitter, original })
    this.current?.splits.push(el)
    return splitter.words as HTMLElement[]
  }

  /** Undo `split()`: Vue's own text nodes go back in, so the text is byte-identical. */
  unsplit(el: HTMLElement): void {
    const split = this.splits.get(el)
    if (!split) return
    this.splits.delete(el)
    // Not splitter.revert(): that re-parses the saved markup into *copies* of the nodes. All it
    // does besides is stop anime's resize watcher — done here — and then Vue's own nodes go back.
    split.splitter.resizeObserver.disconnect()
    clearTimeout(split.splitter.resizeTimeout)
    el.replaceChildren(...split.original)
  }

  /** Run effect code; if it throws, undo everything so the page is never left half-hidden. */
  guard(fn: () => void): void {
    try {
      fn()
    } catch {
      this.dispose()
    }
  }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    for (const fn of this.disposers) { try { fn() } catch { /* keep undoing */ } }
    this.cancelQuiet?.()
    this.cancelQuiet = null
    this.arming.length = 0
    this.chores.length = 0
    for (const timer of this.timers) window.clearTimeout(timer)
    this.timers.clear()
    for (const observer of this.observers) observer.revert()
    this.observers.clear()
    for (const animation of this.playing) animation.cancel()
    this.playing.clear()
    for (const el of [...this.splits.keys()]) this.unsplit(el)
    this.clean([...this.touched])
  }
}
