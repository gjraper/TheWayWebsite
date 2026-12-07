/**
 * "Quiet" moments: the browser is idle AND the reader has not scrolled or touched the page for
 * SCROLL_QUIET ms (a shorter pause is a reader who is still scrolling). All of the motion
 * layer's own work (scanning a page, preparing an element, tidying up after an animation) waits
 * for one, so a reader who scrolls gets the same frame times as a page without the motion layer
 * (ARCHITECTURE §6) — even if that means the things they pass show no effect.
 * Lazy chunk only: this module touches `window` when it is evaluated.
 */
import { SCROLL_QUIET } from './install'

/** Below this much idle time left in a frame, work waits for the next idle period. */
export const IDLE_BUDGET = 8
/** How soon to look again when the moment was not quiet. */
export const QUIET_RETRY = 100
/** Browsers without requestIdleCallback (Safari): a plain timer, this long. */
export const IDLE_FALLBACK = 60

// Until proven otherwise the reader is scrolling: this chunk may be evaluated in mid-scroll (it
// was requested in a quiet moment, but arrived later).
let lastScroll = performance.now()
/** The lowest point of the page (px from its top) that has been on screen since `resetDepth()`. */
let depth = 0
const bottomOfScreen = () => window.scrollY + window.innerHeight
const listen = { passive: true, capture: true }
window.addEventListener('scroll', () => {
  lastScroll = performance.now()
  depth = Math.max(depth, bottomOfScreen())
}, listen)
// A scroll event arrives a frame after the gesture that causes it; the gesture itself is the
// earliest sign that the reader is about to move the page.
for (const type of ['touchstart', 'touchmove', 'wheel', 'pointerdown', 'keydown']) {
  window.addEventListener(type, () => { lastScroll = performance.now() }, listen)
}

/** A new page: only what is on screen now has been seen. */
export function resetDepth(): void {
  depth = bottomOfScreen()
}
/**
 * How far down the page the reader has been. Anything above this line has been on screen (or was
 * scrolled past) and must never be armed — not even if the reader is back above it by now.
 */
export function depthSeen(): number {
  return Math.max(depth, bottomOfScreen())
}

/** Has the reader scrolled (or touched, wheeled, pressed a key) within the last SCROLL_QUIET ms? */
export function isScrolling(): boolean {
  return performance.now() - lastScroll < SCROLL_QUIET
}

/**
 * Run `fn` once, at the next quiet moment (`busy()` can veto, e.g. while an animation is
 * playing). Returns a function that cancels it.
 */
export function whenQuiet(fn: () => void, busy: () => boolean = () => false): () => void {
  let idle = 0
  let timer = 0
  let cancelled = false
  const later = () => { timer = window.setTimeout(attempt, QUIET_RETRY) }
  const attempt = () => {
    timer = 0
    if (cancelled) return
    if (window.requestIdleCallback) {
      idle = window.requestIdleCallback((deadline) => {
        idle = 0
        if (cancelled) return
        if (isScrolling() || busy() || deadline.timeRemaining() < IDLE_BUDGET) later()
        else fn()
      })
    } else {
      timer = window.setTimeout(() => {
        timer = 0
        if (cancelled) return
        if (isScrolling() || busy()) later()
        else fn()
      }, IDLE_FALLBACK)
    }
  }
  attempt()
  return () => {
    cancelled = true
    if (idle) window.cancelIdleCallback?.(idle)
    if (timer) window.clearTimeout(timer)
  }
}
