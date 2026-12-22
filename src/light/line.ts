/**
 * The line — the last stroke of the logo carries on down the page. It is painted with a real
 * brush model (bristles that run dry) into tall canvas tiles that scroll with the page, so the
 * browser scrolls it for free and each frame only adds the few centimetres of ink just drawn.
 *
 * The route comes from the markup: `data-way="x"` (or "x,y") on any element inside the page adds
 * a point at x % of the page width and y % of that element's height. Words: `own` measures x on the
 * element itself (`data-way-s` replaces it below 768 px), `loop` ties a loop there, `pen` ends the line inside the
 * first stroke of the footer's logo, which then writes itself (`data-pen` on [data-way-logo]). Colour follows the ground underneath (data-tone). Spec: DESIGN.md §4.
 */

export interface Pt { x: number; y: number; tone: number; loop?: boolean; /** the line ends here as a pen stroke this many brushes wide */ pen?: number }
interface Sample { x: number; y: number; nx: number; ny: number; s: number; tone: number; /** brush width factor */ w: number; /** 0 → 1: full of ink, steady width */ solid: number }

const TILE = 900
const STEP = 3

/** Smooth curve through points (centripetal-ish Catmull-Rom → samples every STEP px). Pure; unit-tested. */
export function samplePath(points: Pt[], loopR: number): Sample[] {
  const pts: Pt[] = []
  points.forEach((p, i) => {
    pts.push(p)
    if (!p.loop) return
    // A brush loop: down through the point, round and across itself, like the y of the logo.
    const dir = (points[i + 1]?.x ?? p.x) >= p.x ? 1 : -1
    const r = loopR
    pts.push(
      { x: p.x - dir * r * 0.25, y: p.y + r * 1.5, tone: p.tone },
      { x: p.x - dir * r * 1.15, y: p.y + r * 1.75, tone: p.tone },
      { x: p.x - dir * r * 1.05, y: p.y + r * 0.95, tone: p.tone },
      { x: p.x + dir * r * 0.5, y: p.y + r * 0.8, tone: p.tone },
    )
  })
  const out: Sample[] = []
  let s = 0
  let prev: { x: number; y: number } | null = null
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? { ...pts[i]!, x: pts[i]!.x * 2 - pts[i + 1]!.x, y: pts[i]!.y * 2 - pts[i + 1]!.y }
    const p1 = pts[i]!
    const p2 = pts[i + 1]!
    const p3 = pts[i + 2] ?? { ...p2, x: p2.x * 2 - p1.x, y: p2.y * 2 - p1.y }
    const len = Math.hypot(p2.x - p1.x, p2.y - p1.y)
    const d0 = Math.max(1, Math.hypot(p1.x - p0.x, p1.y - p0.y)) ** 0.5
    const d1 = Math.max(1, len) ** 0.5
    const d2 = Math.max(1, Math.hypot(p3.x - p2.x, p3.y - p2.y)) ** 0.5
    // centripetal tangents, scaled to this span
    const tan = (a: Pt, b: Pt, c: Pt, da: number, db: number, k: 'x' | 'y') =>
      ((b[k] - a[k]) / da - (c[k] - a[k]) / (da + db) + (c[k] - b[k]) / db) * d1
    const m1x = tan(p0, p1, p2, d0, d1, 'x'), m1y = tan(p0, p1, p2, d0, d1, 'y')
    const m2x = tan(p1, p2, p3, d1, d2, 'x'), m2y = tan(p1, p2, p3, d1, d2, 'y')
    const n = Math.max(2, Math.ceil((len * 1.15) / STEP))
    for (let j = i === 0 ? 0 : 1; j <= n; j++) {
      const t = j / n, t2 = t * t, t3 = t2 * t
      const a = 2 * t3 - 3 * t2 + 1, b = t3 - 2 * t2 + t, c = -2 * t3 + 3 * t2, d = t3 - t2
      const x = a * p1.x + b * m1x + c * p2.x + d * m2x
      const y = a * p1.y + b * m1y + c * p2.y + d * m2y
      if (prev) s += Math.hypot(x - prev.x, y - prev.y)
      out.push({ x, y, nx: 0, ny: 0, s, w: 1, solid: 0, tone: p1.tone + (p2.tone - p1.tone) * t })
      prev = { x, y }
    }
  }
  // No hand draws a ruler-straight line: let it wander, more on long runs than near its ends.
  const run = s
  const sway = Math.min(26, loopR * 0.3)
  const straight = out.map(o => ({ x: o.x, y: o.y }))
  out.forEach((o, i) => {
    const a = straight[Math.max(0, i - 2)]!, b = straight[Math.min(out.length - 1, i + 2)]!
    const l = Math.hypot(b.x - a.x, b.y - a.y) || 1
    const k = sway * Math.min(1, o.s / 500, (run - o.s) / 400) * (Math.sin(o.s / 190 + 1) * 0.6 + Math.sin(o.s / 83) * 0.25)
    o.x += (-(b.y - a.y) / l) * k
    o.y += ((b.x - a.x) / l) * k
  })
  const pen = points[points.length - 1]?.pen
  // the line swells into the first stroke of the logo
  if (pen) out.forEach((o) => { o.solid = Math.max(0, 1 - (run - o.s) / 340) ** 1.5; o.w = 1 + (pen - 1) * o.solid })
  for (let i = 0; i < out.length; i++) {
    const a = out[Math.max(0, i - 1)]!
    const b = out[Math.min(out.length - 1, i + 1)]!
    const l = Math.hypot(b.x - a.x, b.y - a.y) || 1
    out[i]!.nx = -(b.y - a.y) / l
    out[i]!.ny = (b.x - a.x) / l
  }
  return out
}

/** Index of the furthest sample the brush may have reached when the reader's eye is at `y`. Pure. */
export function headFor(maxY: Float32Array, y: number): number {
  let lo = 0, hi = maxY.length
  while (lo < hi) { const mid = (lo + hi) >> 1; if (maxY[mid]! <= y) lo = mid + 1; else hi = mid }
  return lo
}

/**
 * The brush must arrive a little before the page ends, or a tall window would show the end of the
 * line only at the very last pixel: squeeze whatever lies beyond `end` into the stretch after `knee`. Pure.
 */
export function squeeze(maxY: Float32Array, knee: number, end: number): void {
  const last = maxY[maxY.length - 1]!
  if (last <= end) return
  const from = Math.min(knee, end)
  for (let i = maxY.length - 1; i >= 0 && maxY[i]! > from; i--) maxY[i] = from + ((maxY[i]! - from) * (end - from)) / (last - from)
}

const noise = (x: number, seed: number) => {
  const h = (n: number) => { const v = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453; return v - Math.floor(v) }
  const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f)
  return h(i) + (h(i + 1) - h(i)) * u
}

interface Tile { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; top: number; from: number; to: number; drawn: number }

export interface Line {
  measure(): void
  /** Follow the reader. Returns true while the brush is still moving. */
  frame(scrollY: number, vh: number, dt: number): boolean
  destroy(): void
}

export function createLine(host: HTMLElement, calm: () => boolean): Line {
  const layer = document.createElement('div')
  layer.className = 'way-line'
  layer.setAttribute('aria-hidden', 'true')
  host.prepend(layer)
  const css = getComputedStyle(document.documentElement)
  const rgb = (v: string) => { const n = parseInt(css.getPropertyValue(v).trim().slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255] as const }
  const onNight = rgb('--light'), onMorning = rgb('--dawn')

  let samples: Sample[] = []
  let maxY = new Float32Array(0)
  let hand: { press: number; w: number; ink: number }[] = []
  let tiles: (Tile | null)[] = []
  let head = 0
  let width = 0
  let hostTop = 0
  let brush = 10
  /** The logo is being written: the line may only leave it when the pen gets there (data-way-wait, ms). */
  const wait = Number(host.querySelector<HTMLElement>('[data-way-wait]')?.dataset.wayWait ?? 0)
  const release = performance.now() + wait
  const dpr = Math.min(window.devicePixelRatio || 1, 1.75)
  /** The logo the line ends in. Without this script it simply stands there, finished. */
  const logo = host.querySelector<SVGElement>('[data-way-logo]')
  let ends = false
  function write(state: 'waiting' | 'written' | null) {
    if (!logo || (logo.dataset.pen ?? null) === state) return
    if (state) logo.dataset.pen = state
    else delete logo.dataset.pen
  }

  function measure() {
    const box = host.getBoundingClientRect()
    hostTop = box.top + window.scrollY
    width = box.width
    brush = Math.max(5, Math.min(15, width * 0.0092))
    const points: Pt[] = []
    host.querySelectorAll<HTMLElement>('[data-way]').forEach((el) => {
      const r = el.getBoundingClientRect()
      if (!r.height && !r.width) return
      const [spot = '', ...words] = ((width < 768 && el.dataset.wayS) || el.dataset.way!).split(' ')
      const [xs, ys = '50'] = spot.split(',')
      const tone = el.closest('[data-tone]')?.getAttribute('data-tone') === 'night' ? 0 : 1
      // "self" x: measured on the element (the tail of the logo); otherwise on the page.
      const own = words.includes('own')
      points.push({
        x: own ? r.left - box.left + (r.width * +xs!) / 100 : (width * +xs!) / 100,
        y: r.top - box.top + (r.height * +ys) / 100,
        tone,
        loop: words.includes('loop'),
        // the stem of the T is 4.4 % of the logo's width; a solid stroke covers 1.8 brushes
        pen: words.includes('pen') ? (r.width * 0.044) / (brush * 1.8) : undefined,
      })
    })
    const progress = samples.length ? head / samples.length : 0
    tiles.forEach(free)
    tiles = []
    if (points.length < 2) { samples = []; ends = false; write(null); layer.replaceChildren(); return }
    samples = samplePath(points, Math.min(110, width * 0.09))
    maxY = new Float32Array(samples.length)
    let m = -Infinity
    samples.forEach((p, i) => { m = Math.max(m, p.y); maxY[i] = m })
    ends = !!points[points.length - 1]!.pen
    const vh = window.innerHeight
    // Hold the pen back until most of the logo is in view, but never past the end of the page.
    const hold = ends && logo ? logo.getBoundingClientRect().height * 0.4 : 0
    const end = box.height - vh * 0.28 - 28
    if (hold) for (let i = 0; i < maxY.length; i++) maxY[i]! += hold * Math.max(0, 1 - (maxY.length - i) / 260)
    squeeze(maxY, end - vh * 0.35, end)
    // The hand: pressure swells and thins down the page, lifts at both ends, and the ink runs dry and is dipped again.
    const total = samples[samples.length - 1]!.s
    hand = samples.map((q) => {
      const press = 0.42 + 0.5 * noise(q.s / 330, 1) + 0.16 * noise(q.s / 70, 2)
      const lift = Math.min(1, 0.2 + q.s / 380, (total - q.s) / 160)
      return {
        press,
        w: brush * q.w * (press * Math.max(0.12, lift) * (1 - q.solid) + 0.8 * q.solid),
        ink: 1 - 0.95 * Math.max(0, Math.sin(q.s / 620 + 0.4)) ** 3,
      }
    })
    head = Math.min(samples.length, Math.round(progress * samples.length))
    tiles = new Array(Math.ceil((m + brush * 2) / TILE)).fill(null)
  }

  function free(t: Tile | null | undefined) { if (t) { t.canvas.width = 0; t.canvas.remove() } }

  function openTile(i: number): Tile | null {
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(width * dpr)
    canvas.height = Math.round(TILE * dpr)
    canvas.style.top = `${i * TILE}px`
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    layer.appendChild(canvas)
    const top = i * TILE
    const pad = brush * 2
    let from = samples.findIndex(p => p.y > top - pad)
    let to = samples.length
    while (to > 0 && samples[to - 1]!.y < top - pad) to--
    // (loops may leave a tile and come back: from/to is the hull, stamps outside just miss)
    for (let k = to - 1; k >= 0 && samples[k]!.y > top + TILE + pad; k--) to = k
    if (from < 0) from = to
    return { canvas, ctx, top, from, to, drawn: from }
  }

  /** Paint samples [a, b) onto a tile. */
  function paint(t: Tile, a: number, b: number) {
    const { ctx } = t
    ctx.setTransform(dpr, 0, 0, dpr, 0, -t.top * dpr)
    ctx.lineCap = 'round'
    const bristles = 13
    for (let k = 0; k < bristles; k++) {
      const f = (k / (bristles - 1)) * 2 - 1
      const thick = (brush * 2) / bristles
      let open = false, tint = -1
      for (let i = Math.max(1, a); i < b; i++) {
        const p = samples[i - 1]!, q = samples[i]!
        const { press, w, ink } = hand[i]!
        const solid = q.solid
        const dry = noise(q.s / 95, 20 + k) * 0.75 + noise(q.s / 19, 60 + k) * 0.25
        const on = dry < 0.36 + ink * 0.72 + solid * 0.6 || Math.abs(f) < 0.12
        if (!on) { if (open) { ctx.stroke(); open = false } continue }
        const shade = Math.round(q.tone * 32)
        if (!open || i % 24 === 0 || shade !== tint) {
          if (open) ctx.stroke()
          tint = shade
          const c = shade / 32
          ctx.strokeStyle = `rgb(${onNight.map((v, n) => Math.round(v + (onMorning[n]! - v) * c)).join(' ')})`
          ctx.lineWidth = Math.max(0.6, thick * q.w * Math.max(press, solid) * 1.25)
          ctx.beginPath()
          ctx.moveTo(p.x + p.nx * f * w, p.y + p.ny * f * w)
          open = true
        }
        ctx.lineTo(q.x + q.nx * f * w, q.y + q.ny * f * w)
      }
      if (open) ctx.stroke()
    }
  }

  /** The reader goes back up: take off only the ink beyond `want`, and mend what it ran across (loops). */
  function erase(t: Tile, want: number) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
    for (let i = Math.max(0, want - 1); i < t.drawn; i++) {
      const p = samples[i]!
      x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y)
    }
    const pad = brush * 3
    const snap = (v: number, up: (n: number) => number) => up(v * dpr) / dpr // whole pixels: no seams
    x0 = snap(x0 - pad, Math.floor); y0 = snap(y0 - pad, Math.floor); x1 = snap(x1 + pad, Math.ceil); y1 = snap(y1 + pad, Math.ceil)
    const { ctx } = t
    ctx.save()
    ctx.setTransform(dpr, 0, 0, dpr, 0, -t.top * dpr)
    ctx.beginPath()
    ctx.rect(x0, y0, x1 - x0, y1 - y0)
    ctx.clip()
    ctx.clearRect(x0, y0, x1 - x0, y1 - y0)
    for (let i = t.from; i < want; i++) {
      const inside = (k: number) => { const p = samples[k]!; return p.x > x0 - pad && p.x < x1 + pad && p.y > y0 - pad && p.y < y1 + pad }
      if (!inside(i)) continue
      let end = i
      while (end < want && inside(end)) end++
      paint(t, i, end)
      i = end
    }
    ctx.restore()
  }

  function frame(scrollY: number, vh: number, dt: number): boolean {
    if (!samples.length) return false
    if (wait && !calm() && scrollY < 40 && performance.now() < release) return true
    let target = calm() ? samples.length : headFor(maxY, scrollY - hostTop + vh * 0.72)
    // A written logo keeps its line: going back up, the two leave together.
    if (logo?.dataset.pen === 'written' && target > samples.length - 40) target = samples.length
    const gap = target - head
    // The hand chases the eye: quick when far behind, unhurried when close.
    let step = gap * (1 - Math.exp(-dt / 210))
    // The last stretch is written, not chased: it keeps the pace of a pen, straight into the logo.
    if (ends && gap > 0 && samples.length - head < 420) step = Math.min(gap, Math.max(step, dt * 0.36))
    head = calm() || Math.abs(gap) < 1 ? target : head + step
    const h = Math.round(head)
    write(!ends || calm() ? null : h >= samples.length - 6 ? 'written' : h < samples.length - 40 || !logo?.dataset.pen ? 'waiting' : (logo.dataset.pen as 'written'))
    const top = scrollY - hostTop
    for (let i = 0; i < tiles.length; i++) {
      const near = i * TILE < top + vh * 1.6 && (i + 1) * TILE > top - vh * 0.6
      let t = tiles[i]
      if (!near) { if (t) { free(t); tiles[i] = null } continue }
      t ??= tiles[i] = openTile(i)
      // No canvas to be had (a phone short of memory): no line, and the logo stands finished.
      if (!t) { write(null); return false }
      const want = Math.max(t.from, Math.min(t.to, h))
      if (want > t.drawn) paint(t, t.drawn, want)
      else if (want < t.drawn - 2) {
        erase(t, want)
      } else continue
      t.drawn = want
    }
    return h !== target
  }

  measure()
  // Back in the middle of a page: the line is there already, as the reader left it.
  if (window.scrollY > 40) head = headFor(maxY, window.scrollY - hostTop + window.innerHeight * 0.72)
  return { measure, frame, destroy() { write(null); tiles.forEach(free); layer.remove() } }
}
