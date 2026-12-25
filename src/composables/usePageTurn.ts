import { nextTick, ref } from 'vue'
import { isNavigationFailure, NavigationFailureType, type RouteLocationNormalized, type Router, type RouterScrollBehavior } from 'vue-router'
import { chapterIndex } from '@/content/chapters'
import { isCalm } from './motionPref'

export type TurnDirection = 'forward' | 'back' | 'fade'

/** Decide which way the stroke travels, based on reading order in chapters.ts */
export function turnDirection(fromPath: string, toPath: string): TurnDirection {
  const a = chapterIndex(fromPath)
  const b = chapterIndex(toPath)
  if (a < 0 || b < 0 || a === b) return 'fade'
  return b > a ? 'forward' : 'back'
}

/** Paints over the page and lifts off again (src/light/wipe.ts; src/light/index.ts registers it here once it has arrived). */
export interface Painter {
  cover(forward: boolean): Promise<void>
  reveal(): Promise<void>
  cancel(): void
}
let painter: Painter | null = null
export function setPainter(p: Painter | null): void { painter = p }

/** Path of the page being turned to while the screen is painted over ('' otherwise). */
export const turningTo = ref('')

type PageHook = () => void
type SwapHook = (covered: boolean) => void
const hooks = { leave: new Set<PageHook>(), swapped: new Set<SwapHook>(), settled: new Set<PageHook>() }
const on = <T>(set: Set<T>) => (cb: T) => { set.add(cb); return () => { set.delete(cb) } }
/** A hook must never break navigation, so errors are swallowed. */
const quietly = (run: () => void) => { try { run() } catch { /* keep navigating */ } }

/** Just before the current page goes. */
export const onPageLeave = on(hooks.leave)
/**
 * A page is in the DOM and scrolled to its place: the new one, or the old one again if the
 * navigation came to nothing. `covered` = the screen is still painted over.
 */
export const onPageSwapped = on(hooks.swapped)
/** The screen is clear again. */
export const onPageSettled = on(hooks.settled)

/** A Back gesture the system animates by itself (iOS swipe-back, Android predictive back) must not get a second animation from us. */
let uaAnimated = false
// Here and not in installPageTurn: it has to be heard before the router's own listener, which starts the page turn.
if (!import.meta.env.SSR) window.addEventListener('popstate', (e) => {
  uaAnimated = Boolean((e as PopStateEvent & { hasUAVisualTransition?: boolean }).hasUAVisualTransition)
})

/** The links and questions of a page, in order; and which of them had the focus when an address was left. */
const stops = () => Array.from(document.querySelectorAll<HTMLElement>('a[href], summary'))
const left = new Map<string, number>()
/** Back or Forward: the reader comes to a page they have been on. */
let returned = false

/** Back or Forward: the focus returns to the link the reader left by. */
function resume(to: RouteLocationNormalized): boolean {
  const link = stops()[left.get(to.fullPath) ?? -1]
  link?.focus({ preventScroll: true })
  return Boolean(link) && document.activeElement === link
}

/** A link to a place on the same page takes the focus along, or the next Tab would go on from the link. */
function follow(place: HTMLElement) {
  const el = place.querySelector<HTMLElement>('h2, h3') ?? place
  el.tabIndex = -1
  el.focus({ preventScroll: true })
}

/**
 * Where a page is shown (for the router's `scrollBehavior`): a new page at its top or its #anchor; with Back
 * and Forward, where the reader left it. The router keeps those places. It calls this one tick after
 * the page has changed, just before `afterEach` below goes on, so the screen is still covered and the hooks
 * find the page in its place.
 */
export const placePage: RouterScrollBehavior = (to, from, saved) => {
  const go = (top: number) => window.scrollTo({ top, left: 0, behavior: 'instant' })
  const place = to.hash ? document.getElementById(to.hash.slice(1)) : null
  returned = Boolean(saved && from.matched.length)
  if (saved && returned) {
    go(saved.top)
    if (to.path === from.path && !resume(to) && place) follow(place)
  }
  // The router scrolls to an #anchor itself, below the bar.
  else if (place) {
    if (from.matched.length && to.path === from.path) follow(place)
    return { el: to.hash, top: 88 }
  }
  else if (from.matched.length && to.path !== from.path) go(0)
  return false
}

/**
 * Wire vue-router to the painted page turn:
 *  1. beforeResolve — broad strokes cover the screen (skipped for calm motion or OS gestures)
 *  2. the router swaps the page underneath and puts it in its place (placePage), we move focus to its title
 *  3. afterEach — the strokes lift off.
 * A new navigation while the screen is covered simply changes what is underneath. Every
 * navigation that got as far as `beforeResolve` ends in `afterEach` (done, cancelled or failed),
 * and only the latest one lifts the paint — so the screen can never stay covered.
 * Client-only; a no-op during SSG. Spec: docs/DESIGN.md §4, ARCHITECTURE.md §4.
 */
export function installPageTurn(router: Router): void {
  if (import.meta.env.SSR || typeof document === 'undefined') return

  let ready = false
  router.isReady().then(() => { ready = true }, () => { ready = true })

  let covering: Promise<void> | null = null
  let latest: RouteLocationNormalized | null = null
  const turning = (on: boolean) => document.documentElement.classList.toggle('is-turning', on)

  router.beforeResolve(async (to, from) => {
    const skip = uaAnimated
    uaAnimated = false
    if (!ready) return
    left.set(from.fullPath, stops().indexOf(document.activeElement as HTMLElement))
    if (to.path === from.path) return
    latest = to
    hooks.leave.forEach(cb => quietly(cb))
    if (skip || isCalm() || !painter) {
      // Half-painted by an earlier navigation: clear the screen at once.
      if (covering) { covering = null; turningTo.value = ''; painter?.cancel(); turning(false) }
      return
    }
    turningTo.value = to.path
    turning(true)
    covering ??= painter.cover(turnDirection(from.path, to.path) !== 'back').catch(() => {})
    await covering
  })

  router.afterEach(async (to, _from, failure) => {
    // A link to the page you are on goes back to its top, as on any website.
    if (isNavigationFailure(failure, NavigationFailureType.duplicated) && !to.hash && !covering) {
      window.scrollTo({ top: 0, left: 0, behavior: isCalm() ? 'instant' : 'smooth' })
      document.getElementById('page-title')?.focus({ preventScroll: true })
      return
    }
    // Same page, or a newer navigation took over: that one lifts the paint when its page is in place.
    if (to !== latest) return
    if (!failure) {
      await nextTick() // the page is in the DOM and placePage has run
      // Moving focus to the new page's title announces it to screen readers.
      if (!returned || !resume(to)) document.getElementById('page-title')?.focus({ preventScroll: true })
      if (to !== latest) return
    }
    const covered = Boolean(covering)
    hooks.swapped.forEach(cb => quietly(() => cb(covered)))
    if (covered) {
      covering = null
      turningTo.value = ''
      await painter?.reveal().catch(() => {})
      if (to !== latest) return
    }
    turning(false)
    hooks.settled.forEach(cb => quietly(cb))
  })

  // A lazy page that cannot be fetched (usually because the site was published again since this
  // tab was opened) is loaded the ordinary way instead of leaving a link that does nothing.
  router.onError((_error, to, from) => {
    if (!ready || covering || !from.matched.length || router.currentRoute.value !== from) return
    window.location.assign(router.resolve(to.fullPath).href)
  })
}
