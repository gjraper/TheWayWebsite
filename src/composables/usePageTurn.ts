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

  router.beforeResolve((to, from) => {
    const skip = uaAnimated
    uaAnimated = false
    if (!ready || to.path === from.path) return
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
    if (failure) { current?.finish(); current = null; return }
    if (!ready || to.path === from.path) return

    hasNavigated.value = true
    await nextTick()
    if (!to.hash) window.scrollTo({ top: 0, left: 0, behavior: 'instant' })

    if (turn) {
      // Let the new page lay out/paint once under the overlay, then turn.
      requestAnimationFrame(() => {
        turn.play().finally(() => { if (current === turn) current = null })
      })
    }

    // Accessibility: moving focus to the new page's title announces it.
    await nextTick()
    document.getElementById('page-title')?.focus({ preventScroll: true })
  })
}
