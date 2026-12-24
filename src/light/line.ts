/**
 * The line — the last stroke of the logo carries on down the page. It is painted with a real
 * brush model (bristles that run dry) on short sheets: every few centimetres of it have a small
 * canvas of their own, just as large as their ink. The sheets lie on the page, so the browser
 * scrolls the line for free; a frame only adds the ink just drawn to one small picture, and a
 * finished sheet is never touched again.
 *
 * The route comes from the markup: `data-way="x"` (or "x,y") on any element inside the page adds
 * a point at x % of the page width and y % of that element's height. Words: `own` measures x on the
 * element itself (`data-way-s` replaces it below 48rem), `loop` ties a loop there, `pen` ends the line inside the
 * first stroke of the footer's logo, which then writes itself (`data-pen` on [data-way-logo]). Colour follows the ground underneath (data-tone). Spec: DESIGN.md §4.
 */

import { EYE, follow, headFor, plan, type Plan } from './pen'
import type { Room } from './room'
import { SHAPES, strokeOf, type ShapeName, type Stroke } from './shapes'

export interface Pt { x: number; y: number; tone: number; loop?: boolean; /** the line writes this here (shapes.ts), `size` px tall */ shape?: ShapeName; size?: number; /** half the width of the stroke here, px (inside a shape) */ hw?: number; /** the line ends here as a pen stroke this many brushes wide */ pen?: number }

const COLUMNS = ['x', 'y', 'nx', 'ny', 's', 'tone', 'w', 'solid', 'firm', 'hw', 'from', 'pens', 'second'] as const
/**
 * The line, a few pixels at a time: number i of every column belongs to sample i. Columns of plain numbers,
 * because thousands of little objects held a slow phone up for a tenth of a second on every page.
 *
 * x, y: where; nx, ny: across the brush; s: how far along; tone: of the ground (0 night, 1 morning); w: brush width factor;
 * solid 0 → 1: full of ink, steady width; firm 0 → 1: the pen writes a shape, `hw` px to either side;
 * from: where this bit of ink comes from: the sample before it, or before that where two pens write at once;
 * pens: how many pens are writing here; second: 1 = this is the second one.
 */
export type Path = Record<(typeof COLUMNS)[number], Float64Array> & { length: number }

/** Length of the line on one sheet, px. Shorter: more layers to carry. Longer: more to paint again when the reader goes back up. */
const SHEET = 240
/** No stroke of the brush is longer than this many samples; a sheet begins where strokes begin anyway. */
const STROKE = 24
const BRISTLES = 13
const STEP = 3

const far = (x: number, y: number) => Math.sqrt(x * x + y * y)
/** How much a column grows from `n` samples before number i to `m` after it. */
const gain = (column: Float64Array, i: number, n: number, m = n) => column[Math.min(column.length - 1, i + m)] - column[Math.max(0, i - n)]

function blank(length: number): Path {
  const p = { length } as Path
  for (const k of COLUMNS) p[k] = new Float64Array(length)
  p.w.fill(1)
  p.pens.fill(1)
  return p
}

/**
 * Smooth curve through points (centripetal-ish Catmull-Rom → samples every STEP px) on a page `width` wide (0 = no margins to mind).
 * `phone`: laid out for a phone (a scrollbar can make the page narrower than the window that decides it); `room`: beside the words there. Pure; unit-tested.
 */
export function samplePath(points: Pt[], loopR: number, width = 0, phone = width < 768, room?: Room): Path {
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
    // A brush loop: down through the point, round and across itself, like the y of the logo. No two are quite the same size (its number among the points decides).
    const r = loopR * (1 + 0.14 * Math.sin(i * 2.4)), side = (points[i + 1]?.x ?? p.x) < p.x ? -r : r
    for (const [x, y] of [[-0.25, 1.5], [-1.15, 1.75], [-1.05, 0.95], [0.5, 0.8]] as const) pts.push({ x: p.x + side * x, y: p.y + r * y, tone: p.tone })
  })
  const { out, at } = curve(pts, phone ? width : 0)
  steady(out)
  wander(out, Math.min(26, loopR * 0.3), width, phone)
  room?.lean(out, pts, at) // last, so that nothing takes it nearer to the words again
  // the line swells into the first stroke of the logo
  const pen = points[points.length - 1]?.pen
  const { s, solid, w } = out, run = s[out.length - 1]
  if (pen) for (let i = out.length - 1; i >= 0 && run - s[i] < 340; i--) w[i] = 1 + (pen - 1) * (solid[i] = (1 - (run - s[i]) / 340) ** 1.5)
  brushAcross(out)
  // The second pen starts where the line stands and keeps level with it, all the way down.
  let line = out
  for (const { from, to, pts: more } of pairs.reverse()) line = together(line, at[from]!, at[to]!, curve([pts[from - 1]!, pts[from]!, ...more]))
  let pen1 = 0, pen2 = 0
  for (let i = 0; i < line.length; i++) {
    if (line.second[i]) { line.from[i] = pen2; pen2 = i }
    else { line.from[i] = pen1; pen1 = i; if (line.pens[i] === 1) pen2 = i }
  }
  return line
}

/**
 * The curve itself: samples from the first point to the last, and which sample stands `at` each point. `phone`: the width of a narrow page.
 * Its margin is hardly wider than the line, so at the edge (the outer 5 %) the curve runs straight down through a point: a swing would take it off the page for a whole screen.
 * (0.449: a point at 95 % still counts, the one at 94.8 % in the footer does not. Nor do those of a shape: the line swings into a clef.)
 */
function curve(pts: Pt[], phone = 0): { out: Path; at: number[] } {
  const written = (a: Pt, b: Pt) => a.hw !== undefined && b.hw !== undefined
  const steps = pts.slice(1).map((b, i) => {
    const a = pts[i]!
    return Math.max(2, Math.ceil((far(b.x - a.x, b.y - a.y) * 1.15) / (written(a, b) ? STEP / 2 : STEP)))
  })
  const out = blank(steps.reduce((n, k) => n + k, 1)), at = [0]
  const { x, y, s, tone, firm, hw } = out
  const beyond = (a: Pt, b: Pt): Pt => ({ ...a, x: a.x * 2 - b.x, y: a.y * 2 - b.y })
  let o = 0
  steps.forEach((n, i) => {
    const p1 = pts[i]!, p2 = pts[i + 1]!
    const p0 = pts[i - 1] ?? beyond(p1, p2), p3 = pts[i + 2] ?? beyond(p2, p1)
    const root = (a: Pt, b: Pt) => Math.max(1, far(b.x - a.x, b.y - a.y)) ** 0.5
    const d0 = root(p0, p1), d1 = root(p1, p2), d2 = root(p2, p3)
    // centripetal tangents, scaled to this span
    const tan = (a: Pt, b: Pt, c: Pt, da: number, db: number, k: 'x' | 'y') =>
      phone && k === 'x' && b.y > a.y && !b.hw && Math.abs(b.x / phone - 0.5) > 0.449 ? 0 : ((b[k] - a[k]) / da - (c[k] - a[k]) / (da + db) + (c[k] - b[k]) / db) * d1
    const m1x = tan(p0, p1, p2, d0, d1, 'x'), m1y = tan(p0, p1, p2, d0, d1, 'y')
    const m2x = tan(p1, p2, p3, d1, d2, 'x'), m2y = tan(p1, p2, p3, d1, d2, 'y')
    const { x: x1, y: y1 } = p1, { x: x2, y: y2 } = p2
    const shape = written(p1, p2), w1 = p1.hw || 0, w2 = p2.hw || 0, w0 = p0.hw ?? w1, w3 = p3.hw ?? w1
    for (let j = i === 0 ? 0 : 1; j <= n; j++, o++) {
      const t = j / n, t2 = t * t, t3 = t2 * t
      const a = 2 * t3 - 3 * t2 + 1, b = t3 - 2 * t2 + t, c = -2 * t3 + 3 * t2, d = t3 - t2
      x[o] = a * x1 + b * m1x + c * x2 + d * m2x
      y[o] = a * y1 + b * m1y + c * y2 + d * m2y
      if (o) s[o] = s[o - 1] + far(x[o] - x[o - 1], y[o] - y[o - 1])
      tone[o] = p1.tone + (p2.tone - p1.tone) * t
      if (shape) { firm[o] = 1; hw[o] = Math.max(0.3, a * w1 + b * (w2 - w0) / 2 + c * w2 + d * (w3 - w1) / 2) }
    }
    at.push(o - 1)
  })
  return { out, at }
}

/**
 * No hand draws a ruler-straight line: let it wander, more on long runs than near its ends.
 * In the margin the words are close by: there it only wanders outwards, towards the edge of the page.
 * And hardly at all where the way turns: both arms of a turn would move inwards, and the turn become a point.
 */
function wander({ x, y, s, firm, length }: Path, sway: number, width: number, phone: boolean): void {
  const run = s[length - 1], wasX = x.slice(), wasY = y.slice(), reach = Math.round(sway * 4)
  for (let i = 0; i < length; i++) {
    const dx = gain(wasX, i, 2), dy = gain(wasY, i, 2), l = far(dx, dy) || 1
    // how straight the way is here, a few hundred px of it: as the crow flies ÷ along the line
    const straight = far(gain(wasX, i, reach), gain(wasY, i, reach)) / (gain(s, i, reach) || 1)
    const free = Math.sin(s[i] / 190 + 1) * 0.6 + Math.sin(s[i] / 83) * 0.25
    const nx = -dy / l
    const right = x[i] > width / 2
    const edge = (right ? width - x[i] : x[i]) / width
    const margin = width && Math.min(1, Math.max(0, phone ? 1.25 - edge * 4 : 2 - edge * 16)) // 1 up to 1/16 of the page; 0 from 1/8, on phones from 5/16: a slower change, or the line has a knuckle there
    const whole = phone && width ? Math.min(1, Math.max(0, edge * 43 - 0.73)) : 1 // on a phone never so far out that the edge of the page cuts the brush: hardly at all 2 % from it, in full from 4 %
    const k = sway * whole * straight ** 3 * (1 - firm[i]) * Math.min(1, s[i] / 500, (run - s[i]) / 400) * (free + ((right ? nx : -nx) * (free + 0.85) ** 2 / 3.4 - free) * margin)
    x[i] += nx * k
    y[i] += (dx / l) * k
  }
}

/** Which way is across the brush, at every sample of one stroke. */
function brushAcross({ x, y, nx, ny, firm, length }: Path): void {
  for (let i = 0; i < length; i++) {
    // Where the pen turns straight back (the arms of the cross) the brush does not twist: a blunt end.
    const on = i && firm[i] === 1 && gain(x, i, 1, 0) * gain(x, i, 0, 1) + gain(y, i, 1, 0) * gain(y, i, 0, 1) < 0 ? 0 : 1
    const dx = gain(x, i, 1, on), dy = gain(y, i, 1, on), l = far(dx, dy) || 1
    nx[i] = -dy / l
    ny[i] = dx / l
  }
}

/** The hand steadies itself on the way into a shape and lets go again after it. */
function steady({ s, firm, hw, length }: Path): void {
  const REACH = 150
  const pass = (from: number, to: number, step: number) => {
    let last = -1
    for (let i = from; i !== to; i += step) {
      if (firm[i] === 1) { last = i; continue }
      if (last < 0) continue
      const t = 1 - Math.abs(s[i] - s[last]) / REACH
      if (t > firm[i]) { firm[i] = t * t * (3 - 2 * t); hw[i] = hw[last] }
    }
  }
  pass(0, length, 1)
  pass(length - 1, -1, -1)
}

/**
 * A second pen comes down beside the line, between its samples `start` and `end`. (Its curve begins one point early, with
 * the line's own way in.) Its samples are sorted in by height, so that neither pen gets ahead of the other.
 */
function together(line: Path, start: number, end: number, { out: side, at }: ReturnType<typeof curve>): Path {
  brushAcross(side)
  const fork = at[1]!, order: number[] = [] // sample r of the line, or ~r of the second pen
  let i = start + 1, j = fork + 1, low = -Infinity, low2 = -Infinity
  while (i <= end || j < side.length) {
    const y = i > end ? Infinity : Math.max(low, line.y[i]), y2 = j < side.length ? Math.max(low2, side.y[j]) : Infinity
    if (y2 <= y) { low2 = y2; order.push(~j++) } else { low = y; order.push(i++) }
  }
  const both = blank(line.length + side.length - fork - 1), ahead = line.s[start] - side.s[fork]
  for (const k of COLUMNS) {
    both[k].set(line[k].subarray(0, start + 1))
    both[k].set(line[k].subarray(end + 1), start + 1 + order.length)
    order.forEach((r, n) => { both[k][start + 1 + n] = r < 0 ? side[k][~r] : line[k][r] })
  }
  order.forEach((r, n) => {
    const o = start + 1 + n
    both.pens[o] = 2
    if (r < 0) { both.second[o] = 1; both.s[o] += ahead }
  })
  return both
}

/** Where one sheet ends and the next begins: only where strokes begin anyway, so that it adds no joint, and never while two pens are at work. Pure. */
export function cutSheets({ s, pens, length }: Pick<Path, 's' | 'pens' | 'length'>): number[] {
  const cuts = [0]
  for (let i = STROKE; i < length; i += STROKE) if (pens[i] === 1 && s[i] - s[cuts[cuts.length - 1]!] >= SHEET) cuts.push(i)
  return [...cuts, length]
}

/**
 * Where a sheet may begin or end: at the first canvas pixel from `v` on, up or down, that begins together with a whole px of the page
 * and a pixel of the screen. Anywhere else the browser would shift it and stretch it a little to fit. `size`: of a canvas pixel, in px;
 * `ratio`: screen pixels to a px. Pure.
 */
export function pixelEdge(v: number, dir: 1 | -1, size: number, ratio: number): number {
  const off = (n: number) => Math.abs(n - Math.round(n))
  const first = dir > 0 ? Math.ceil(v) : Math.floor(v)
  let best = first, miss = 1
  for (let n = first; miss > 0.01 && Math.abs(n - first) < 40; n += dir) {
    const m = Math.max(off(n * size), off(n * size * ratio))
    if (m < miss) { best = n; miss = m }
  }
  return best
}

/** A random number for every whole x, and a soft curve from one to the next. They are kept: each costs a sine, and the brush asks for the same ones hundreds of times. */
const known: number[][] = []
const random = (n: number, seed: number) => { const v = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453; return v - Math.floor(v) }
export const noise = (x: number, seed: number) => {
  const h = (known[seed] ??= []), i = Math.floor(x), f = x - i
  const a = (h[i] ??= random(i, seed)), b = (h[i + 1] ??= random(i + 1, seed))
  return a + (b - a) * (f * f * (3 - 2 * f))
}

/** A short length of the line, samples `from` … `to`, on a canvas of its own: there is one only while it has ink on it, near the screen. */
interface Sheet {
  from: number; to: number
  /** Where on the page, px. */ top: number; bottom: number
  canvas: HTMLCanvasElement | null; ctx: CanvasRenderingContext2D | null
  /** Ink up to here. */ drawn: number
}

export interface Line {
  /** Where is everything now? Has to be asked once before the first frame. Costs little while nothing has moved (on a phone the words are looked at each time). */
  measure(): void
  /** Follow the reader. Returns true while the brush is still moving. */
  frame(scrollY: number, vh: number, dt: number): boolean
  /** Its canvases have been wiped: the next frame writes them again. */
  renew(): void
  destroy(): void
}

/** `beside`: how to find the room beside the words (room.ts), once that is here. */
export function createLine(host: HTMLElement, calm: () => boolean, beside?: () => typeof import('./room').roomBeside | undefined): Line {
  const layer = document.createElement('div')
  layer.className = 'way-line'
  layer.setAttribute('aria-hidden', 'true')
  host.prepend(layer)
  const css = getComputedStyle(document.documentElement)
  const rgb = (v: string) => { const n = parseInt(css.getPropertyValue(v).trim().slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255] as const }
  const onNight = rgb('--light'), onMorning = rgb('--dawn')
  /** The ink, in 33 steps from night to morning. */
  const inks = Array.from({ length: 33 }, (_, i) => `rgb(${onNight.map((v, n) => Math.round(v + ((onMorning[n]! - v) * i) / 32)).join(' ')})`)

  let line = blank(0)
  let when: Plan = plan(line, STEP, 0, 0, 0)
  /** The hand at every sample (worked out when its sheet is opened): how far the stroke goes to either side, how fat one bristle is, which ink, and a bit for each bristle that still holds some. */
  let half = new Float64Array(0), fat = half, tint = new Uint8Array(0), wet = new Uint16Array(0)
  let sheets: Sheet[] = []
  /** The sheets of a line that has moved: they stay until the new ones are painted. */
  let old: Sheet[] = []
  let route = '', limits = ''
  let head = 0
  let lastY = window.scrollY
  let width = 0
  let hostTop = 0
  let brush = 10
  /** How far ink can lie from the path: the widest stroke on the page, and a little. */
  let reach = 20
  let dpr = 1, ratio = 1
  /** The logo is being written: the line may only leave it when the pen gets there (data-way-wait, ms). */
  const wait = Number(host.querySelector<HTMLElement>('[data-way-wait]')?.dataset.wayWait ?? 0)
  const release = performance.now() + wait
  /** The logo the line ends in. Without this script it simply stands there, finished. */
  const logo = host.querySelector<SVGElement>('[data-way-logo]')
  let ends = false
  function write(state: 'waiting' | 'written' | null) {
    if (!logo || (logo.dataset.pen ?? null) === state) return
    if (state) logo.dataset.pen = state
    else delete logo.dataset.pen
  }

  function measure() {
    const box = host.getBoundingClientRect(), vh = window.innerHeight
    const phone = !matchMedia('(min-width: 48rem)').matches // the very question the style sheets ask: also with a scrollbar, with larger text, and at 767.2 px in a zoomed window
    hostTop = box.top + window.scrollY
    width = box.width
    ratio = window.devicePixelRatio || 1
    dpr = Math.min(ratio, 1.75)
    brush = Math.max(5, Math.min(15, width * 0.0092))
    const points: Pt[] = []
    host.querySelectorAll<HTMLElement>('[data-way]').forEach((el) => {
      const r = el.getBoundingClientRect()
      if (!r.height && !r.width) return
      const [spot = '', ...words] = ((phone && el.dataset.wayS) || el.dataset.way!).split(' ')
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
    // The pen gets as far as this, at the very end of the page, and the logo is written once more than half of it can be seen.
    const low = vh * (1 - EYE), end = box.height - low - 28
    const sign = ends && logo ? logo.getBoundingClientRect() : null, seen = sign ? sign.top - box.top + sign.height * 0.6 - low : undefined

    // Mostly nothing has moved: the fonts were there already, a page turn is over, a phone's toolbar slid away.
    const room = phone ? beside?.()?.(host, width, box.height, brush + 12) : undefined
    const now = JSON.stringify([ratio, width, room?.key, points], (k, v) => (k > 'w' ? Math.round(v) : v)), bounds = [vh, end, seen].join() // (x and y to the pixel)
    if (now === route && bounds === limits) return
    const eye = window.scrollY - hostTop + vh * EYE
    const first = !line.length, moved = now !== route, behind = Math.max(0, headFor(when.due, eye) - head)
    if (moved) {
      line = points.length > 1 ? samplePath(points, Math.min(110, width * 0.09), width, phone, room) : blank(0)
      const { length, y } = line, cuts = cutSheets(line)
      half = new Float64Array(length)
      fat = new Float64Array(length)
      tint = new Uint8Array(length)
      wet = new Uint16Array(length)
      reach = brush * 2
      for (let i = 0; i < length; i++) reach = Math.max(reach, brush * line.w[i] + 4, line.hw[i] * line.firm[i] + 4)
      old.push(...sheets.filter(s => s.canvas))
      sheets = cuts.slice(1).map((to, i) => {
        const from = cuts[i]!
        let top = Infinity, bottom = -Infinity
        for (let k = from; k < to; k++) { top = Math.min(top, y[k]); bottom = Math.max(bottom, y[k]) }
        return { from, to, top: top - 40, bottom: bottom + 40, canvas: null, ctx: null, drawn: from }
      })
      if (!length) { clear(old); sheets = []; ends = false; write(null) }
    }
    route = now
    limits = bounds
    when = plan(line, STEP, width, vh, end, seen)
    // The pen is where it was: as far behind the reader as before. (A new line, back in the middle of a page, is there already, as the reader left it.)
    if (moved && (!first || window.scrollY > 40)) head = Math.max(0, headFor(when.due, eye) - behind)
  }

  const clear = (list: Sheet[]) => { for (const s of list.splice(0)) free(s) }
  function free(s: Sheet) {
    if (!s.canvas) return
    s.canvas.width = 0
    s.canvas.remove()
    s.canvas = s.ctx = null
    s.drawn = s.from
  }

  /** The hand: pressure swells and thins down the page, lifts at both ends, and the ink runs dry and is dipped again. */
  function hand(from: number, to: number) {
    const total = line.s[line.length - 1], thick = (brush * 2) / BRISTLES
    for (let i = from; i < to; i++) {
      const s = line.s[i], solid = line.solid[i], firm = line.firm[i], w = line.w[i]
      const press = 0.42 + 0.5 * noise(s / 330, 1) + 0.16 * noise(s / 70, 2)
      const lift = Math.min(1, 0.2 + s / 380, (total - s) / 160)
      half[i] = brush * w * (press * Math.max(0.12, lift) * (1 - solid) + 0.8 * solid) * (1 - firm) + line.hw[i] * firm
      fat[i] = Math.max(0.6, thick * w * Math.max(press, solid) * 1.25 * (1 - firm) + ((half[i] * 3.1) / BRISTLES) * firm)
      tint[i] = Math.round(line.tone[i] * 32)
      const ink = (1 - 0.95 * Math.max(0, Math.sin(s / 620 + 0.4)) ** 3) * (1 - firm) + (0.54 + 0.5 * noise(s / 60, 3)) * firm
      const full = 0.36 + ink * 0.72 + solid * 0.6
      let bits = 1 << (BRISTLES >> 1) // the middle one never runs dry
      for (let k = 0; k < BRISTLES; k++) if (noise(s / 95, 20 + k) * 0.75 + noise(s / 19, 60 + k) * 0.25 < full) bits |= 1 << k
      wet[i] = bits
    }
  }

  /** Give a sheet its canvas, just as large as its ink. False: there is none to be had. */
  function open(sheet: Sheet): boolean {
    hand(sheet.from, sheet.to)
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
    for (let i = sheet.from; i < sheet.to; i++) {
      const r = half[i] + fat[i] * 2 + STEP + 1, x = line.x[i], y = line.y[i] // (a bristle that turns sharply makes a point)
      x0 = Math.min(x0, x - r); x1 = Math.max(x1, x + r); y0 = Math.min(y0, y - r); y1 = Math.max(y1, y + r)
    }
    // The page is W canvas pixels wide; no sheet is needed beyond its edges.
    const W = Math.round(width * dpr), edge = (v: number, dir: 1 | -1, size = 1 / dpr) => pixelEdge(v * dpr, dir, size, ratio)
    const left = Math.max(0, edge(x0, -1, width / W)), right = Math.min(W, edge(x1, 1, width / W)), top = edge(y0, -1), bottom = edge(y1, 1)
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, right - left)
    canvas.height = bottom - top
    const ctx = canvas.getContext('2d')
    if (!ctx) return false
    ctx.setTransform(dpr, 0, 0, dpr, -left, -top)
    ctx.lineCap = 'round'
    // Across the page in shares of its width: while a window is being resized the ink stays about where it belongs.
    canvas.style.cssText = `left:${(left / W) * 100}%;width:${(canvas.width / W) * 100}%;top:${top / dpr}px;height:${canvas.height / dpr}px`
    sheet.canvas = canvas
    sheet.ctx = ctx
    return true
  }

  /** Paint samples [a, b) of the line onto their sheet. */
  function paint(ctx: CanvasRenderingContext2D, a: number, b: number) {
    const { x, y, nx, ny, firm, from, second } = line
    let pens = 1
    for (let i = a; i < b; i++) if (second[i]) pens = 2
    for (let k = 0; k < BRISTLES * pens; k++) {
      const pen = k < BRISTLES ? 0 : 1, bit = 1 << (k % BRISTLES), f = ((k % BRISTLES) / (BRISTLES - 1)) * 2 - 1
      let open = false, ink = -1, now = 0
      for (let i = Math.max(1, a); i < b; i++) {
        if (second[i] !== pen) continue
        if (!(wet[i] & bit)) { if (open) { ctx.stroke(); open = false } continue }
        // Few, long strokes: every joint shows as a bead. In a shape a new one starts when the pressure changes.
        if (!open || i % STROKE === 0 || tint[i] !== ink || (firm[i] && Math.abs(fat[i] - now) > now * 0.12)) {
          if (open) ctx.stroke()
          ctx.strokeStyle = inks[ink = tint[i]]!
          ctx.lineWidth = now = fat[i]
          ctx.beginPath()
          const p = from[i]
          ctx.moveTo(x[p] + nx[p] * f * half[i], y[p] + ny[p] * f * half[i])
          open = true
        }
        ctx.lineTo(x[i] + nx[i] * f * half[i], y[i] + ny[i] * f * half[i])
      }
      if (open) ctx.stroke()
    }
  }

  function frame(scrollY: number, vh: number, dt: number): boolean {
    const n = line.length
    if (!n) return false
    const dy = scrollY - lastY, top = scrollY - hostTop, before = head
    lastY = scrollY
    if (wait && !calm() && scrollY < 40 && performance.now() < release) return true
    head = calm() ? n : follow(when, head, top, vh, dy, dt, reach)
    const h = Math.round(head)
    write(!ends || calm() ? null : h >= n - 6 ? 'written' : h < n - 40 || !logo?.dataset.pen ? 'waiting' : (logo.dataset.pen as 'written'))

    let spare = true, later = false
    for (let i = 0; i < sheets.length; i++) {
      const sheet = sheets[i]!
      const want = Math.max(sheet.from, Math.min(sheet.to, h))
      const away = Math.max(sheet.top - top - vh, top - sheet.bottom) / vh // from the screen, in screens
      if (want <= (sheet.from || 1) || away > (sheet.canvas ? 1.5 : 1)) { free(sheet); continue }
      if (want <= sheet.drawn && want >= sheet.drawn - 2) continue
      // What can be seen is always up to date. The rest has time: one sheet a frame, and only those the brush has left.
      if (away > 0.25) {
        if (want < sheet.to) continue
        if (!spare) { later = true; continue }
        spare = false
      }
      // No canvas to be had (a phone short of memory): no line, and the logo stands finished.
      if (!sheet.canvas && !open(sheet)) { write(null); return false }
      const canvas = sheet.canvas!, ctx = sheet.ctx!
      if (want < sheet.drawn) {
        // The reader went back up: only this one sheet is written again, as far as that. (Wherever on the page it lies.)
        ctx.clearRect(-99, -99, 1e6, 1e6)
        sheet.drawn = sheet.from
      }
      paint(ctx, sheet.drawn, want)
      sheet.drawn = want
      // Onto the page only now: Safari paints a canvas without ink into a layer as large as the page. Later ink lies on top.
      if (!canvas.parentNode) layer.insertBefore(canvas, sheets.slice(i + 1).find(s => s.canvas)?.canvas ?? null)
    }
    if (old.length) clear(old)
    return head !== before || later
  }

  return { measure, frame, renew() { sheets.forEach(free) }, destroy() { write(null); clear(old); clear(sheets); layer.remove() } }
}
