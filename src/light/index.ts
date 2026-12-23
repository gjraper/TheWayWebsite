/**
 * The light: everything that moves, in one lazy chunk (~10 KB gzip, no libraries) with ONE
 * animation loop. It reads the page's data-attributes and drives the sky, the line, the
 * reveals and the painted page turn. Pages never import anything from here. ARCHITECTURE.md §4.
 */
import { isCalm, onMotionChange } from '@/composables/motionPref'
import { onPageSettled, onPageSwapped, setPainter } from '@/composables/usePageTurn'
import { createLine, type Line } from './line'
import { createReveals } from './reveal'
import { createSky } from './sky'
import { createWipe } from './wipe'

interface Band { top: number; bottom: number; from: number; to: number }

export function start(): void {
  const main = document.getElementById('main')!
  const way = document.getElementById('way')!
  const root = document.documentElement
  const skyCanvas = document.querySelector<HTMLCanvasElement>('.sky')!
  const sky = createSky(skyCanvas, isCalm, (on) => { root.classList.toggle('has-sky', on); measure() })
  const reveals = createReveals(isCalm)
  const wipe = createWipe(document.querySelector<HTMLCanvasElement>('.wipe')!, (on) => { if (!on) wipe?.cancel(); setPainter(on ? wipe : null) })
  setPainter(wipe)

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
    // Draw at once: measuring empties the line's canvases, and no frame may show it missing.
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
    const dt = Math.min(64, now - last || 16)
    last = now
    const y = window.scrollY
    reveals.frame(y, vh)
    const drawing = line?.frame(y, vh, dt) ?? false
    if (sky) {
      sky.visible = bands.some(b => b.top < y + vh && b.bottom > y)
      if (sky.visible) sky.target = dayAt(y)
      else sky.jump(dayAt(y))
      sky.frame(now, dt)
    }
    if (drawing) awake = 3
    // Clouds keep the loop alive only while the sky is on screen; otherwise it sleeps.
    if (!document.hidden && ((sky?.visible && !isCalm()) || awake-- > 0)) raf = requestAnimationFrame(frame)
  }
  function wake() {
    awake = 3
    if (!raf && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame) }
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

  let resizing = 0
  const remeasure = () => { window.clearTimeout(resizing); resizing = window.setTimeout(() => { sky?.resize(); measure() }, 120) }
  new ResizeObserver(remeasure).observe(way)
  window.addEventListener('resize', remeasure)
  window.addEventListener('scroll', wake, { passive: true })
  document.addEventListener('visibilitychange', wake)
  window.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') sky?.pointer((e.clientX / window.innerWidth) * 2 - 1) }, { passive: true })
  void document.fonts?.ready.then(measure)
  onMotionChange(() => open(false))
  onPageSwapped(open)
  onPageSettled(measure)
}
