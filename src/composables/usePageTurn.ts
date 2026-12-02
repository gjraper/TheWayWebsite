import { nextTick, ref } from 'vue'
import type { RouteLocationNormalized, Router } from 'vue-router'
import { chapterIndex } from '@/content/chapters'

export type TurnDirection = 'forward' | 'back' | 'fade'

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

/** Measure where the paper sheet sits so only the sheet (not the desk) turns. */
function measureSheet(root: HTMLElement) {
  const sheet = document.querySelector<HTMLElement>('.sheet')
  if (!sheet) return
  const r = sheet.getBoundingClientRect()
  const vw = root.clientWidth
  root.style.setProperty('--sheet-left', `${Math.max(0, Math.round(r.left))}px`)
  root.style.setProperty('--sheet-right', `${Math.max(0, Math.round(vw - r.right))}px`)
}

/** One record per navigation, so overlapping turns never share state. */
interface TurnRecord {
  done?: () => void
  settled: boolean
}

/**
 * Wire vue-router navigation into the View Transitions API so every route
 * change turns the page. Client-only; a no-op during SSG.
 * Spec: docs/DESIGN.md §4.
 */
export function installPageTurn(router: Router): void {
  if (import.meta.env.SSR || typeof document === 'undefined') return

  const root = document.documentElement
  const supportsVT = typeof document.startViewTransition === 'function'
  if (!supportsVT) root.classList.add('no-vt')

  const pending = new WeakMap<RouteLocationNormalized, TurnRecord>()
  let active: ViewTransition | null = null
  let ready = false
  router.isReady().then(() => { ready = true }, () => { ready = true })

  // Browser back/forward gestures that the OS already animates (iOS swipe-back,
  // Android predictive back) must not get a second animation from us.
  let uaAnimated = false
  window.addEventListener('popstate', (e) => {
    uaAnimated = Boolean((e as PopStateEvent & { hasUAVisualTransition?: boolean }).hasUAVisualTransition)
  }, { capture: true })

  router.beforeResolve((to, from) => {
    const skipForUA = uaAnimated
    uaAnimated = false
    if (!ready || !supportsVT || skipForUA || to.path === from.path) return

    // A turn already in flight? Jump it to the end before starting the next.
    active?.skipTransition()

    root.dataset.turn = prefersReducedMotion() ? 'fade' : turnDirection(from.path, to.path)
    measureSheet(root)

    const rec: TurnRecord = { settled: false }
    pending.set(to, rec)

    return new Promise<void>((resolve) => {
      const transition = document.startViewTransition(
        () => new Promise<void>((done) => {
          // Old page is captured. If the navigation already finished (or was
          // cancelled) don't wait; otherwise let the router commit the route.
          if (rec.settled) { done(); return }
          rec.done = done
          resolve()
        }),
      )
      active = transition
      transition.ready.catch(() => resolve())
      transition.finished.finally(() => {
        if (active === transition) {
          active = null
          delete root.dataset.turn
        }
        resolve()
      })
    })
  })

  router.afterEach(async (to, from, failure) => {
    const rec = pending.get(to)
    if (rec) rec.settled = true
    if (!ready) return
    if (failure) { rec?.done?.(); return }

    if (to.path !== from.path) hasNavigated.value = true

    await nextTick()
    if (to.path !== from.path && !to.hash) window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
    rec?.done?.()

    if (to.path === from.path) return
    // Accessibility: moving focus to the new page's title announces it.
    await nextTick()
    document.getElementById('page-title')?.focus({ preventScroll: true })

    if (!supportsVT) {
      const body = document.querySelector<HTMLElement>('.sheet__body')
      body?.classList.remove('is-entering')
      void body?.offsetWidth
      body?.classList.add('is-entering')
    }
  })
}
