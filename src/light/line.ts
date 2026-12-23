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

import { EYE, follow, headFor, plan, type Plan } from './pen'
import { SHAPES, strokeOf, type ShapeName, type Stroke } from './shapes'

export interface Pt { x: number; y: number; tone: number; loop?: boolean; /** the line writes this here (shapes.ts), `size` px tall */ shape?: ShapeName; size?: number; /** half the width of the stroke here, px (inside a shape) */ hw?: number; /** the line ends here as a pen stroke this many brushes wide */ pen?: number }
interface Sample {
  x: number; y: number; nx: number; ny: number; s: number; tone: number
  /** brush width factor */ w: number
  /** 0 → 1: full of ink, steady width */ solid: number
  /** 0 → 1: the pen writes a shape, `hw` px to either side */ firm: number; hw: number
  /** where this bit of ink comes from: the sample before it, or before that where two pens write at once */ from: number
  /** how many pens are writing here, and whether this is the second one */ pens: number; second: boolean
}

const TILE = 900
const STEP = 3

/** Smooth curve through points (centripetal-ish Catmull-Rom → samples every STEP px) on a page `width` wide (0 = no margins to mind). Pure; unit-tested. */
export function samplePath(points: Pt[], loopR: number, width = 0): Sample[] {
  const pts: Pt[] = []
  const pairs: { from: number; to: number; pts: Pt[] }[] = []
  points.forEach((p, i) => {
    if (p.shape) {
      const h = p.size ?? loopR * 2
      const at = ([x, y, w]: Stroke[number]): Pt => ({ x: p.x + x * h, y: p.y + y * h, tone: p.tone, hw: w * h, size: h })
      const { line, second, from, to } = strokeOf(p.shape, (points[i - 1]?.x ?? p.x) < p.x, (points[i + 1]?.x ?? p.x) < p.x)
      if (second) pairs.push({ from: pts.length + from, to: pts.length + to, pts: second.map(at) })
      pts.push(...line.map(at))
      return
    }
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
  const { out, at } = curve(pts)
  steady(out)
  // No hand draws a ruler-straight line: let it wander, more on long runs than near its ends.
  // In the margin the words are close by: there it only wanders outwards, towards the edge of the page.
  const run = out[out.length - 1]?.s ?? 0
  const sway = Math.min(26, loopR * 0.3)
  const straight = out.map(o => ({ x: o.x, y: o.y }))
  out.forEach((o, i) => {
    const a = straight[Math.max(0, i - 2)]!, b = straight[Math.min(out.length - 1, i + 2)]!
    const l = Math.hypot(b.x - a.x, b.y - a.y) || 1
    const free = Math.sin(o.s / 190 + 1) * 0.6 + Math.sin(o.s / 83) * 0.25
    const nx = -(b.y - a.y) / l
    const right = o.x > width / 2
    const margin = width && Math.min(1, Math.max(0, 2 - ((right ? width - o.x : o.x) / width) * 16)) // 1 up to 1/16 of the page, 0 from 1/8
    const k = sway * (1 - o.firm) * Math.min(1, o.s / 500, (run - o.s) / 400) * (free + ((right ? nx : -nx) * (free + 0.85) ** 2 / 3.4 - free) * margin)
    o.x += nx * k
    o.y += ((b.x - a.x) / l) * k
  })
  const pen = points[points.length - 1]?.pen
  // the line swells into the first stroke of the logo
  if (pen) out.forEach((o) => { o.solid = Math.max(0, 1 - (run - o.s) / 340) ** 1.5; o.w = 1 + (pen - 1) * o.solid })
  brushAcross(out)
  // The second pen starts where the line stands and keeps level with it, all the way down.
  for (const { from, to, pts: more } of pairs.reverse()) {
    const start = at[from]!, fork = out[start]!
    const side = curve([pts[from - 1]!, pts[from]!, ...more])
    const second = side.out.slice(side.at[1]!)
    brushAcross(second)
    const s0 = fork.s - second[0]!.s
    second.shift()
    const line = out.slice(start + 1, at[to]! + 1), both: Sample[] = []
    let low = -Infinity, low2 = -Infinity
    while (line.length || second.length) {
      const y = Math.max(low, line[0]?.y ?? Infinity), y2 = Math.max(low2, second[0]?.y ?? Infinity)
      const o = y2 <= y ? second.shift()! : line.shift()!
      if (y2 <= y) { low2 = y2; o.second = true; o.s += s0 } else low = y
      o.pens = 2
      both.push(o)
    }
    out.splice(start + 1, at[to]! - start, ...both)
  }
  let pen1 = 0, pen2 = 0
  out.forEach((o, i) => {
    if (o.second) { o.from = pen2; pen2 = i }
    else { o.from = pen1; pen1 = i; if (o.pens === 1) pen2 = i }
  })
  return out
}

/** The curve itself: samples from the first point to the last, and which sample stands `at` each point. */
function curve(pts: Pt[]): { out: Sample[]; at: number[] } {
  const out: Sample[] = [], at = [0]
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
    const firm = p1.hw !== undefined && p2.hw !== undefined
    const hw = [p0, p1, p2, p3].map(p => p.hw ?? (p1.hw || 0))
    const n = Math.max(2, Math.ceil((len * 1.15) / (firm ? STEP / 2 : STEP)))
    for (let j = i === 0 ? 0 : 1; j <= n; j++) {
      const t = j / n, t2 = t * t, t3 = t2 * t
      const a = 2 * t3 - 3 * t2 + 1, b = t3 - 2 * t2 + t, c = -2 * t3 + 3 * t2, d = t3 - t2
      const x = a * p1.x + b * m1x + c * p2.x + d * m2x
      const y = a * p1.y + b * m1y + c * p2.y + d * m2y
      if (prev) s += Math.hypot(x - prev.x, y - prev.y)
      out.push({ x, y, nx: 0, ny: 0, s, w: 1, solid: 0, tone: p1.tone + (p2.tone - p1.tone) * t, firm: firm ? 1 : 0, hw: firm ? Math.max(0.3, a * hw[1]! + b * (hw[2]! - hw[0]!) / 2 + c * hw[2]! + d * (hw[3]! - hw[1]!) / 2) : 0, from: 0, pens: 1, second: false })
      prev = { x, y }
    }
    at.push(out.length - 1)
  }
  return { out, at }
}

/** Which way is across the brush, at every sample of one stroke. */
function brushAcross(out: Sample[]): void {
  for (let i = 0; i < out.length; i++) {
    const a = out[Math.max(0, i - 1)]!, o = out[i]!
    let b = out[Math.min(out.length - 1, i + 1)]!
    // Where the pen turns straight back (the arms of the cross) the brush does not twist: a blunt end.
    if (i && o.firm === 1 && (o.x - a.x) * (b.x - o.x) + (o.y - a.y) * (b.y - o.y) < 0) b = o
    const l = Math.hypot(b.x - a.x, b.y - a.y) || 1
    o.nx = -(b.y - a.y) / l
    o.ny = (b.x - a.x) / l
  }
}

/** The hand steadies itself on the way into a shape and lets go again after it. */
function steady(out: Sample[]): void {
  const REACH = 150
  const pass = (from: number, to: number, step: number) => {
    let last: Sample | null = null
    for (let i = from; i !== to; i += step) {
      const o = out[i]!
      if (o.firm === 1) { last = o; continue }
      if (!last) continue
      const t = 1 - Math.abs(o.s - last.s) / REACH
      if (t > o.firm) { o.firm = t * t * (3 - 2 * t); o.hw = last.hw }
    }
  }
  pass(0, out.length, 1)
  pass(out.length - 1, -1, -1)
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
  let when: Plan = plan([], STEP, 0, 0, 0)
  /** What the path was made from: nothing is painted again as long as this stays the same. */
  let made = ''
  let lastY = window.scrollY
  let hand: { press: number; w: number; ink: number }[] = []
  let tiles: (Tile | null)[] = []
  let head = 0
  let width = 0
  let hostTop = 0
  let brush = 10
  /** How far ink can lie from the path: the widest stroke on the page, and a little. */
  let reach = 20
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
      // "cross" or "cross:1.2": a shape, and how large beside the usual size
      const [shape, scale = '1'] = words.map(w => w.split(':')).find(([w]) => w! in SHAPES) ?? []
      points.push({
        x: own ? r.left - box.left + (r.width * +xs!) / 100 : (width * +xs!) / 100,
        y: r.top - box.top + (r.height * +ys) / 100,
        tone,
        loop: words.includes('loop'),
        shape: shape as ShapeName | undefined,
        size: Math.min(280, 64 + width * 0.15) * +scale,
        // the stem of the T is 4.4 % of the logo's width; a solid stroke covers 1.8 brushes
        pen: words.includes('pen') ? (r.width * 0.044) / (brush * 1.8) : undefined,
      })
    })
    ends = !!points[points.length - 1]?.pen
    const vh = window.innerHeight, eye = window.scrollY - hostTop + vh * EYE
    /** When each bit of the line is written: that also depends on the height of the window. */
    const time = () => {
      const sign = ends && logo ? logo.getBoundingClientRect() : null
      // The logo is written once more than half of it can be seen.
      when = plan(samples, STEP, width, vh, box.height - vh * (1 - EYE) - 28, sign ? sign.top - box.top + sign.height * 0.6 - vh * (1 - EYE) : undefined)
    }
    const from = JSON.stringify([width, points.map(p => [Math.round(p.x), Math.round(p.y), Math.round(p.size ?? 0), p.tone, p.loop, p.shape, p.pen])])
    if (from === made) return time()
    made = from
    const behind = samples.length ? Math.max(0, headFor(when.due, eye) - head) : 0, first = !samples.length
    tiles.forEach(free)
    tiles = []
    if (points.length < 2) { samples = []; ends = false; write(null); layer.replaceChildren(); return }
    samples = samplePath(points, Math.min(110, width * 0.09), width)
    time()
    // The hand: pressure swells and thins down the page, lifts at both ends, and the ink runs dry and is dipped again.
    const total = samples[samples.length - 1]!.s
    hand = samples.map((q) => {
      const press = 0.42 + 0.5 * noise(q.s / 330, 1) + 0.16 * noise(q.s / 70, 2)
      const lift = Math.min(1, 0.2 + q.s / 380, (total - q.s) / 160)
      return {
        press,
        w: brush * q.w * (press * Math.max(0.12, lift) * (1 - q.solid) + 0.8 * q.solid) * (1 - q.firm) + q.hw * q.firm,
        ink: (1 - 0.95 * Math.max(0, Math.sin(q.s / 620 + 0.4)) ** 3) * (1 - q.firm) + (0.54 + 0.5 * noise(q.s / 60, 3)) * q.firm,
      }
    })
    reach = Math.max(brush * 2, hand.reduce((m, h) => Math.max(m, h.w), 0) + 4)
    // The pen is where it was: as far behind the reader as before.
    if (!first) head = Math.max(0, headFor(when.due, eye) - behind)
    tiles = new Array(Math.ceil((samples.reduce((m, p) => Math.max(m, p.y), 0) + reach) / TILE)).fill(null)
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
    const pad = reach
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
    let two = false
    for (let i = a; i < b; i++) two ||= samples[i]!.second
    for (let k = 0; k < (two ? bristles * 2 : bristles); k++) {
      const f = ((k % bristles) / (bristles - 1)) * 2 - 1
      const thick = (brush * 2) / bristles
      let open = false, tint = -1, fat = 0
      for (let i = Math.max(1, a); i < b; i++) {
        const q = samples[i]!, p = samples[q.from]!
        if (two && q.second !== k >= bristles) continue
        const { press, w, ink } = hand[i]!
        const dry = noise(q.s / 95, 20 + (k % bristles)) * 0.75 + noise(q.s / 19, 60 + (k % bristles)) * 0.25
        const on = dry < 0.36 + ink * 0.72 + q.solid * 0.6 || Math.abs(f) < 0.12
        if (!on) { if (open) { ctx.stroke(); open = false } continue }
        const shade = Math.round(q.tone * 32)
        // Few, long strokes: every joint shows as a bead. In a shape a new one starts when the pressure changes.
        const now = Math.max(0.6, thick * q.w * Math.max(press, q.solid) * 1.25 * (1 - q.firm) + (w * 3.1 / bristles) * q.firm)
        if (!open || i % 24 === 0 || shade !== tint || (q.firm && Math.abs(now - fat) > fat * 0.12)) {
          if (open) ctx.stroke()
          tint = shade
          const c = shade / 32
          ctx.strokeStyle = `rgb(${onNight.map((v, n) => Math.round(v + (onMorning[n]! - v) * c)).join(' ')})`
          ctx.lineWidth = fat = now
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
    const pad = reach + brush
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
    const dy = scrollY - lastY, top = scrollY - hostTop
    lastY = scrollY
    if (wait && !calm() && scrollY < 40 && performance.now() < release) return true
    const before = head
    head = calm() ? samples.length : follow(when, head, top, vh, dy, dt, reach)
    const h = Math.round(head)
    write(!ends || calm() ? null : h >= samples.length - 6 ? 'written' : h < samples.length - 40 || !logo?.dataset.pen ? 'waiting' : (logo.dataset.pen as 'written'))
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
    return head !== before
  }

  measure()
  // Back in the middle of a page: the line is there already, as the reader left it.
  if (window.scrollY > 40) head = headFor(when.due, window.scrollY - hostTop + window.innerHeight * EYE)
  return { measure, frame, destroy() { write(null); tiles.forEach(free); layer.remove() } }
}
