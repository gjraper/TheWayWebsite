/**
 * The only part of the motion layer that lives in the shared bundle: decide whether there is any
 * motion at all and, if so, fetch the lazy chunk (./index.ts — anime.js and the four effects).
 * Client-only; nothing here touches `window` until it is called.
 */

/** Dev-only preview override (`?motion=on`); can never become true in a production build. */
let forced = false

/** False for readers who prefer reduced motion: then the chunk is never fetched. */
export function motionEnabled(): boolean {
  return forced || !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}

/**
 * The reader counts as scrolling until this long after the last scroll event: a pause of a few
 * hundred ms is someone reading a line on their way down, about to move again. Nothing of the
 * motion layer is fetched, evaluated or prepared while they scroll (see ./quiet.ts).
 */
export const SCROLL_QUIET = 700

/**
 * @param whenIdle schedules the fetch (main.ts passes its requestIdleCallback wrapper).
 */
export function installMotion(whenIdle: (cb: () => void) => void): void {
  // Previewing on a machine with Reduce Motion on: open any URL with ?motion=on (dev server
  // only). The flag is module state, so it lasts until the tab is reloaded without it.
  if (import.meta.env.DEV && new URLSearchParams(window.location.search).get('motion') === 'on') forced = true
  if (!motionEnabled()) return
  let scrolled = 0
  const onScroll = () => { scrolled = Date.now() }
  window.addEventListener('scroll', onScroll, { passive: true })
  const attempt = () => whenIdle(() => {
    // Evaluating the chunk is work too: not while the reader is scrolling.
    if (Date.now() - scrolled < SCROLL_QUIET) {
      window.setTimeout(attempt, SCROLL_QUIET)
      return
    }
    window.removeEventListener('scroll', onScroll)
    // If the chunk fails to load the pages simply stay as they were rendered.
    import('./index').then(m => m.startMotion(), () => {})
  })
  attempt()
}
