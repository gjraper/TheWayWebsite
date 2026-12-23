/**
 * Reveals and scroll-linked values, driven by attributes in the markup (DESIGN.md §4):
 *
 *   data-reveal="rise | words | sweep"  plays once as the element arrives (CSS does the moving)
 *   data-ink                            words of a <SplitText> light up as they are read
 *   data-scrub="in,out"                 sets --p (0 → 1) while the element crosses the screen
 *   data-scrub="in,out,steps"           sets --p to the number of steps reached (0, 1 … steps), so that a scene with many
 *                                       words in it is styled again only when one of them has to move
 *
 * Nothing on screen is ever hidden: an element is only armed while it is still below the fold, or
 * while the painted page turn covers the top of a new page. A reader who came back to the middle of a page
 * has seen what is on the screen and above it: that just stands there. If this file never loads, everything just shows.
 */
interface Inked { el: HTMLElement; words: HTMLElement[]; top: number; height: number; lit: number }
interface Scrubbed { el: HTMLElement; top: number; height: number; from: number; to: number; steps: number; p: number }

export interface Reveals {
  scan(root: HTMLElement, covered: boolean): void
  measure(): void
  frame(scrollY: number, vh: number): void
  clear(): void
}

/** Words still to be read: dimmer, but never too dim to read (3:1 at poster size). */
const UNLIT = 0.55
const clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)

/** Progress of a box through the screen: 0 when its top is `from` down the screen, 1 when its bottom is `to` down. Pure. */
export function passage(top: number, height: number, scrollY: number, vh: number, from: number, to: number): number {
  const start = top - vh * from
  const end = top + height - vh * to
  return end <= start ? (scrollY >= start ? 1 : 0) : clamp((scrollY - start) / (end - start))
}

/** How many of the steps the reader has reached. One counts a little after its place begins. Pure. */
export const stepsReached = (p: number, steps: number): number => Math.min(steps, Math.max(0, Math.ceil(p * steps - 0.12)))

export function createReveals(calm: () => boolean): Reveals {
  let inked: Inked[] = []
  let scrubbed: Scrubbed[] = []
  const armed = new Set<HTMLElement>()

  const settle = (el: HTMLElement) => { armed.delete(el); el.classList.remove('is-armed', 'is-in'); el.style.removeProperty('--d') }
  const seen = new IntersectionObserver((entries) => {
    let order = 0
    for (const e of entries) {
      if (!e.isIntersecting) continue
      const el = e.target as HTMLElement
      seen.unobserve(el)
      // Things that arrive together follow one another.
      el.style.setProperty('--d', `${Math.min(order++, 6) * 90}ms`)
      el.classList.add('is-in')
      window.setTimeout(settle, 2600, el)
    }
  }, { rootMargin: '0px 0px -10% 0px' })

  function measure() {
    const y = window.scrollY
    for (const it of [...inked, ...scrubbed]) {
      const r = it.el.getBoundingClientRect()
      it.top = r.top + y
      it.height = r.height
    }
  }

  function clear() {
    seen.disconnect()
    armed.forEach(settle)
    inked.forEach(i => i.words.forEach(w => w.style.removeProperty('opacity')))
    scrubbed.forEach(s => s.el.style.removeProperty('--p'))
    inked = []
    scrubbed = []
  }

  return {
    measure,
    clear,
    scan(root, covered) {
      clear()
      if (calm()) return
      const fold = covered && window.scrollY < 1 ? -Infinity : window.innerHeight * 0.96
      root.querySelectorAll<HTMLElement>('[data-reveal]').forEach((el) => {
        const { top, bottom } = el.getBoundingClientRect()
        if (top < fold || bottom < 0) return
        el.classList.add('is-armed')
        armed.add(el)
        seen.observe(el)
      })
      root.querySelectorAll<HTMLElement>('[data-ink]').forEach((el) => {
        inked.push({ el, words: Array.from(el.querySelectorAll<HTMLElement>('.w > span')), top: 0, height: 0, lit: -1 })
      })
      root.querySelectorAll<HTMLElement>('[data-scrub]').forEach((el) => {
        const [from = 1, to = 0, steps = 0] = (el.dataset.scrub || '1,0').split(',').map(Number)
        scrubbed.push({ el, top: 0, height: 0, from, to, steps, p: -1 })
      })
      measure()
    },
    frame(scrollY, vh) {
      for (const it of scrubbed) {
        let p = passage(it.top, it.height, scrollY, vh, it.from, it.to)
        if (it.steps) p = stepsReached(p, it.steps)
        else if (Math.abs(p - it.p) < 0.0005 && p !== 0 && p !== 1) continue
        if (p === it.p) continue
        it.p = p
        it.el.style.setProperty('--p', p.toFixed(4))
      }
      for (const it of inked) {
        const lit = passage(it.top, it.height, scrollY, vh, 0.84, 0.56) * (it.words.length + 3)
        if (lit === it.lit) continue
        const a = Math.max(0, Math.floor(Math.min(lit, it.lit)) - 4)
        const b = it.lit < 0 ? it.words.length : Math.min(it.words.length, Math.ceil(Math.max(lit, it.lit)) + 1)
        for (let i = it.lit < 0 ? 0 : a; i < b; i++) it.words[i]!.style.opacity = (UNLIT + (1 - UNLIT) * clamp((lit - i) / 3)).toFixed(3)
        it.lit = lit
      }
    },
  }
}
