/**
 * The light: everything that moves, in a lazy chunk (~12 KB gzip, no libraries) with ONE
 * animation loop. It reads the page's data-attributes and drives the sky, the line and the
 * reveals; the painted page turn comes in a small chunk of its own. Pages never import anything
 * from here. ARCHITECTURE.md §4.
 */
import { isCalm, onMotionChange } from '@/composables/motionPref'
import { onPageLeave, onPageSettled, onPageSwapped, setPainter } from '@/composables/usePageTurn'
import { createLine, type Line } from './line'
import { createSwitch } from './ab'
import type { Land } from './land'
import { createReveals } from './reveal'
import { createSky } from './sky'

interface Band { top: number; bottom: number; from: number; to: number }

export function start(): void {
  const main = document.getElementById('main')!
  const way = document.getElementById('way')!
  const root = document.documentElement
  const skyCanvas = document.querySelector<HTMLCanvasElement>('.sky')!
  const sky = createSky(skyCanvas, isCalm, (on) => { root.classList.toggle('has-sky', on); measure() })
  const reveals = createReveals(isCalm)

  // The brush for the page turn comes in a file of its own, and is got ready once there is time. Until it is here, or if it never comes, pages just change.
  import('./wipe').then((brush) => {
    const wipe = brush.createWipe(document.querySelector<HTMLCanvasElement>('.wipe')!, (on) => { if (!on) wipe.cancel(); setPainter(on ? wipe : null) })
    setPainter(wipe)
    const idle = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 1500))
    idle(() => wipe.prepare(), { timeout: 4000 })
  }, () => {})

  // --- Three backdrops to choose from: the hills in the sky's own picture, or North Austin in a picture of its own, without and with the campus.
  const landCanvas = document.querySelector<HTMLCanvasElement>('.land')!
  let land: Land | null = null
  /** Its file is on the way, or here. */
  let coming = false
  /** There is a land to be seen. */
  let seen = false
  let austin = false
  let campus = false
  let gone = 0
  const detail = () => Math.min(window.devicePixelRatio || 1, 2) * [1, 1, 0.6, 0.4][sky?.level ?? 0]!
  function choose(which: number) {
    austin = which > 0
    campus = which > 1
    root.toggleAttribute('data-land', austin && !!sky)
    if (land) land.campus = campus
    else if (austin && sky && !coming) {
      coming = true
      import('./land').then(({ createLand }) => {
        land = createLand(landCanvas, () => skyCanvas.clientHeight, (there) => { seen = there; show(); wake() })
        if (land) land.campus = campus
        land?.resize(detail())
        wake()
      }, () => { coming = false })
    }
    show()
    measure()
    wake()
  }
  /** The hills go when the land stands before them, not earlier: nobody shall see the sky without a ground, and if there never is a land they simply stay. */
  function show() {
    const there = austin && seen
    root.classList.toggle('has-land', there)
    window.clearTimeout(gone)
    if (!sky) return
    if (there) gone = window.setTimeout(() => { sky.hills = 0; wake() }, 800)
    else sky.hills = 1
  }

  let line: Line | null = null
  let bands: Band[] = []
  let vh = window.innerHeight
  let raf = 0
  let last = 0
  let awake = 0

  function measure() {
    vh = window.innerHeight
    const y = window.scrollY
    bands = Array.from(document.querySelectorAll<HTMLElement>('[data-sky]'), (el) => {
      const r = el.getBoundingClientRect()
      const [from = 0, to = from] = el.dataset.sky!.split(',').map(Number)
      return { top: r.top + y, bottom: r.bottom + y, from, to }
    })
    reveals.measure()
    line?.measure()
    // Draw at once: when something has moved, no frame may show the ink where it was.
    awake = 3
    cancelAnimationFrame(raf)
    frame(performance.now())
  }

  /** What time is it, where the reader is? */
  function dayAt(y: number): number {
    let day = bands[0]?.from ?? 0.1
    let above = Infinity
    for (const b of bands) {
      // A section's hour begins when it holds half the screen, or at once if no sky is left above it.
      if (y + vh * 0.55 < b.top && above > y) break
      above = b.bottom
      const span = Math.max(vh * 0.5, b.bottom - b.top - vh)
      day = b.from + (b.to - b.from) * Math.min(1, Math.max(0, (y - b.top) / span))
    }
    return day
  }

  function frame(now: number) {
    raf = 0 // first, so that an error in one frame can never stop the next
    const ms = now - last || 16
    const dt = Math.min(64, ms)
    last = now
    const y = window.scrollY
    reveals.frame(y, vh)
    const drawing = line?.frame(y, vh, dt) ?? false
    let alive = false
    if (sky) {
      sky.visible = bands.some(b => b.top < y + vh && b.bottom > y)
      if (sky.visible) sky.target = dayAt(y)
      else sky.jump(dayAt(y))
      alive = sky.frame(now, dt, ms)
      // While a page turns nothing of it is built, but it has the hour of the new page as soon as the sky has.
      if (austin && land && (!sky.busy || seen) && (sky.visible || !seen)) { land.resize(detail()); alive = land.frame(now, sky.day) || alive }
    }
    if (drawing) awake = 3
    // Clouds keep the loop alive only while the sky is on screen; otherwise it sleeps.
    if (alive || awake-- > 0) next()
  }
  /** One frame at a time, however many ask for it: two would move everything twice as fast. */
  function next() {
    if (!document.hidden) raf ||= requestAnimationFrame(frame)
  }
  function wake() {
    awake = 3
    if (!raf) last = performance.now()
    next()
  }

  function open(covered: boolean) {
    line?.destroy()
    line = createLine(way, isCalm)
    reveals.scan(main, covered)
    measure()
    sky?.jump(dayAt(window.scrollY))
    wake()
  }

  if (sky) root.classList.add('has-sky') // before measuring: some layouts depend on it
  open(false)
  createSwitch(choose)

  let resizing = 0
  const remeasure = () => { window.clearTimeout(resizing); resizing = window.setTimeout(() => { sky?.resize(); measure() }, 120) }
  new ResizeObserver(remeasure).observe(way)
  window.addEventListener('resize', remeasure)
  window.addEventListener('scroll', wake, { passive: true })
  document.addEventListener('visibilitychange', wake)
  window.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') sky?.pointer((e.clientX / window.innerWidth) * 2 - 1) }, { passive: true })
  // A graphics reset (a driver starts anew, a phone wants its memory back) wipes every canvas. The sky is painted again by itself (gl.ts), the line from here.
  for (const reset of ['contextrestored', 'webglcontextrestored']) document.addEventListener(reset, () => { line?.renew(); wake() }, true)
  void document.fonts?.ready.then(measure)
  onMotionChange(() => open(false))
  // While a page is turning, the clouds behind it hold still.
  onPageLeave(() => { if (sky) sky.busy = true })
  onPageSwapped(open)
  onPageSettled(() => { if (sky) sky.busy = false; measure() })
}
