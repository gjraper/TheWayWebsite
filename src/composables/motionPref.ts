import { ref } from 'vue'

/**
 * Motion preference: 'full' or 'calm'. It starts from the reader's system setting (Reduce Motion)
 * and can be changed from the footer or the menu; the choice is remembered.
 *
 * The value lives on <html data-motion="…">, set before first paint by the inline script in
 * index.html. Without JavaScript there is no attribute and nothing moves. All motion CSS is
 * written under [data-motion='full'], never under a media query. Spec: DESIGN.md §4.
 */
export type Motion = 'full' | 'calm'

export const motion = ref<Motion>('full')
const listeners = new Set<(m: Motion) => void>()

export const isCalm = (): boolean => document.documentElement.dataset.motion !== 'full'

/** Read what the inline script decided (call after mount). */
export function syncMotion(): void { motion.value = isCalm() ? 'calm' : 'full' }

/** `own`: the reader pressed the switch. Only that is remembered (the privacy note says so). */
export function setMotion(value: Motion, own = true): void {
  // Some scenes are much taller in full motion: keep the reader at the section they are in.
  const middle = window.innerHeight / 2
  const here = Array.from(document.querySelectorAll('main > *, main section, .site-footer'))
    .filter((el) => { const r = el.getBoundingClientRect(); return r.top <= middle && r.bottom > middle }).pop()
  const top = here?.getBoundingClientRect().top ?? 0
  document.documentElement.dataset.motion = value
  if (here) window.scrollBy({ top: here.getBoundingClientRect().top - top, behavior: 'instant' })
  motion.value = value
  if (own) try { localStorage.setItem('tw-motion', value) } catch { /* private mode */ }
  listeners.forEach(cb => cb(value))
}

/** Reduce Motion is switched in the system while the page is open: the page follows, unless the reader has chosen here. */
export function followSystem(): void {
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', (e) => {
    let chosen: string | null = null
    try { chosen = localStorage.getItem('tw-motion') } catch { /* private mode */ }
    if (!chosen) setMotion(e.matches ? 'calm' : 'full', false)
  })
}

export function onMotionChange(cb: (m: Motion) => void): () => void {
  listeners.add(cb)
  return () => { listeners.delete(cb) }
}
