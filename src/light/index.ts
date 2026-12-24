/**
 * The light: everything that moves, in a lazy chunk (~12 KB gzip, no libraries) with ONE
 * animation loop. It reads the page's data-attributes and drives the sky, the line and the
 * reveals; the painted page turn comes in a small chunk of its own. Pages never import anything
 * from here. ARCHITECTURE.md §4.
 */
import { isCalm, onMotionChange } from '@/composables/motionPref'
import { onPageLeave, onPageSettled, onPageSwapped, setPainter } from '@/composables/usePageTurn'
import { createLine, type Line } from './line'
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

  // The land comes in a file of its own as well: until it is there, or if it never comes, the sky ends at a plain (sky.ts).
  const landCanvas = document.querySelector<HTMLCanvasElement>('.land')!
  let land: Land | null = null
  /** There is a land to be seen. */
  let seen = false
  /** So many of its pixels to one of the page (as the sky's, it follows what the machine can do). 0 = the window is another: look at its size again. */
  let fine = 0
  const detail = () => Math.min(window.devicePixelRatio || 1, 2) * [1, 1, 0.6, 0.4][sky?.level ?? 0]!
  if (sky) import('./land').then(({ createLand }) => {
    land = createLand(landCanvas, () => skyCanvas.clientHeight, (there) => { root.classList.toggle('has-land', seen = there); wake() })
    wake()
  }, () => {})

  // On a phone the line leans into the room beside the words: a file of its own too, which only narrow screens load. The first line waits for it, but no longer than 2 s; without it the line keeps to the edge.
  const wide = matchMedia('(min-width: 48rem)')
  let room: typeof import('./room') | undefined
  let ready = wide.matches
  const roomy = () => {
    if (wide.matches || room) return
    const go = () => { if (!ready) { ready = true; begin() } measure() }
    void import('./room').then((r) => { room = r; r.watch(way, remeasure) }, () => {}).then(go)
    window.setTimeout(() => ready || go(), 2000)
  }
  wide.addEventListener('change', roomy)
  roomy()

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
    const ms = Math.max(0, now - last) || 16 // (after a measure() the next frame can carry an earlier time)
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
      // The land has the hour that is painted on the sky, at any moment. While a page turns nothing of it is built.
      if (land && (seen ? sky.visible : !sky.busy)) {
        if (!sky.busy && fine !== detail()) land.resize(fine = detail())
        alive = land.frame(now, sky.day, sky.busy) || alive
      }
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

  function begin() {
    line?.destroy()
    line = ready ? createLine(way, isCalm, () => room?.roomBeside) : null
  }
  function open(covered: boolean) {
    begin()
    reveals.scan(main, covered)
    measure()
    sky?.jump(dayAt(window.scrollY))
    wake()
  }

  if (sky) root.classList.add('has-sky') // before measuring: some layouts depend on it
  open(false)

  let resizing = 0
  const remeasure = () => { window.clearTimeout(resizing); resizing = window.setTimeout(() => { sky?.resize(); fine = 0; measure() }, 120) }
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
