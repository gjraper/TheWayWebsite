import { nextTick, ref } from 'vue'
import type { Router } from 'vue-router'
import { chapterIndex } from '@/content/chapters'
import { prepareTurn, type CurlDirection, type PreparedTurn } from './pageCurl'

export type TurnDirection = CurlDirection

/** Decide which way the page turns, based on reading order in chapters.ts */
export function turnDirection(fromPath: string, toPath: string): TurnDirection {
  const a = chapterIndex(fromPath)
  const b = chapterIndex(toPath)
  if (a < 0 || b < 0 || a === b) return 'fade'
  return b > a ? 'forward' : 'back'
}

/** True once the reader has turned at least one page (used to show the cover only on arrival). */
export const hasNavigated = ref(false)

type PageHook = () => void
const leaveHooks = new Set<PageHook>()
const settledHooks = new Set<PageHook>()
let turning = false

/** A hook must never break navigation, so errors are swallowed. */
function emit(hooks: Set<PageHook>): void {
  hooks.forEach((cb) => { try { cb() } catch { /* a hook must not stop the page turn */ } })
}

/**
 * Hooks for the lazy motion layer (src/motion). `onPageLeave` runs just before the current page
 * is frozen for a turn (so it can put the page back exactly as rendered); `onPageSettled` runs
 * when that navigation's turn has finished playing — or right away when there is no turn — and
 * not at all if another navigation started meanwhile. Both return an unsubscribe function.
 */
export function onPageLeave(cb: PageHook): () => void {
  leaveHooks.add(cb)
  return () => { leaveHooks.delete(cb) }
}
export function onPageSettled(cb: PageHook): () => void {
  settledHooks.add(cb)
  return () => { settledHooks.delete(cb) }
}
/** True from the moment a page starts leaving until its navigation has settled. */
export function isPageTurning(): boolean {
  return turning
}

function prefersReducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
}

/**
 * Wire vue-router navigation to the page-curl engine (./pageCurl.ts):
 *  1. beforeResolve — freeze the current page on screen as a sliced overlay
 *  2. the router swaps the page underneath and we reset scroll
 *  3. afterEach — play the curl (forward: old page curls away; back: the
 *     previous page curls back in over it), then remove the overlay.
 * Client-only; a no-op during SSG. Spec: docs/DESIGN.md §4.
 */
export function installPageTurn(router: Router): void {
  if (import.meta.env.SSR || typeof document === 'undefined') return

  let ready = false
  router.isReady().then(() => { ready = true }, () => { ready = true })

  // Back/forward gestures the OS already animates (iOS swipe-back, Android
  // predictive back) must not get a second animation from us.
  let uaAnimated = false
  window.addEventListener('popstate', (e) => {
    uaAnimated = Boolean((e as PopStateEvent & { hasUAVisualTransition?: boolean }).hasUAVisualTransition)
  }, { capture: true })

  let current: PreparedTurn | null = null
  let pendingFor: string | null = null
  /** Counts navigations that left a page, so a superseded one never reports "settled". */
  let nav = 0

  router.beforeResolve((to, from) => {
    const skip = uaAnimated
    uaAnimated = false
    if (!ready || to.path === from.path) return
    nav++
    turning = true
    emit(leaveHooks)
    // A turn still in motion? Snap it to the end before starting the next.
    current?.finish()
    current = null
    pendingFor = null
    if (skip) return
    const dir: TurnDirection = prefersReducedMotion() ? 'fade' : turnDirection(from.path, to.path)
    current = prepareTurn(dir)
    pendingFor = to.fullPath
  })

  router.afterEach(async (to, from, failure) => {
    const turn = pendingFor === to.fullPath ? current : null
    const id = nav
    const settle = () => {
      if (!turning || id !== nav) return
      turning = false
      emit(settledHooks)
    }
    if (failure) { current?.finish(); current = null; settle(); return }
    if (!ready || to.path === from.path) return

    hasNavigated.value = true
    await nextTick()
    if (!to.hash) {
      // Open the new page lined up with the page being turned: if the reader
      // was scrolled into the old page, its top edge was at (or above) the top
      // of the screen, so put the new page's top edge there too — otherwise
      // the desk margin above the new page shows through as a "jump".
      const sheet = document.querySelector<HTMLElement>('.sheet')
      const oldTop = turn?.sheetTop ?? Number.POSITIVE_INFINITY
      const sheetDocTop = sheet ? sheet.getBoundingClientRect().top + window.scrollY : 0
      const y = Number.isFinite(oldTop) ? Math.max(0, sheetDocTop - Math.max(0, oldTop)) : 0
      window.scrollTo({ top: y, left: 0, behavior: 'instant' })
    }

    if (turn) turn.play().finally(() => { if (current === turn) current = null; settle() })

    // Accessibility: moving focus to the new page's title announces it.
    await nextTick()
    document.getElementById('page-title')?.focus({ preventScroll: true })
    if (!turn) settle()
  })
}
