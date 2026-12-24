import { readdirSync, readFileSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createGl } from '@/light/gl'
import { createLine, cutSheets, noise, pixelEdge, samplePath as columns, type Pt } from '@/light/line'
import { createPace, LEVELS } from '@/light/pace'
import { EYE, follow, headFor, plan as schedule, squeeze } from '@/light/pen'
import { createReveals, passage, stepsReached } from '@/light/reveal'
import { SHAPES, type ShapeName } from '@/light/shapes'
import { FAR, grain, hourOf } from '@/light/sky'

const at = (x: number, y: number, more: Partial<Pt> = {}): Pt => ({ x, y, tone: 0, ...more })
/** The line is kept in columns; one object per sample is easier to ask questions of. */
const samplePath = (...route: Parameters<typeof columns>) => {
  const { x, y, nx, ny, s, tone, w, solid, firm, hw, from, pens, second, length } = columns(...route)
  return Array.from({ length }, (_, i) => ({ x: x[i], y: y[i], nx: nx[i], ny: ny[i], s: s[i], tone: tone[i], w: w[i], solid: solid[i], firm: firm[i], hw: hw[i], from: from[i], pens: pens[i], second: second[i] === 1 }))
}
type Samples = ReturnType<typeof samplePath>
type Rest<T extends unknown[]> = T extends [unknown, ...infer R] ? R : never
const plan = (s: Samples, ...more: Rest<Parameters<typeof schedule>>) => schedule({ length: s.length, y: s.map(p => p.y), firm: s.map(p => p.firm), pens: s.map(p => p.pens) }, ...more)

function expectSound(samples: Samples) {
  expect(samples.length).toBeGreaterThan(1)
  samples.forEach((p, i) => {
    for (const k of ['x', 'y', 'nx', 'ny', 's', 'w', 'tone'] as const) expect(Number.isFinite(p[k]), `${k} of sample ${i}`).toBe(true)
    if (i) expect(p.s).toBeGreaterThanOrEqual(samples[p.from]!.s)
  })
}
const nearest = (samples: Samples, p: Pt) => Math.min(...samples.map(s => Math.hypot(s.x - p.x, s.y - p.y)))
/** The sharpest bend of a way: the radius, px, of the smallest circle through three of its samples. */
const sharpest = (s: Samples) => Math.min(...s.slice(2, -2).map((b, i) => {
  const a = s[i]!, c = s[i + 4]!, side = (p: typeof a, q: typeof a) => Math.hypot(p.x! - q.x!, p.y! - q.y!)
  const twice = Math.abs((b.x! - a.x!) * (c.y! - a.y!) - (b.y! - a.y!) * (c.x! - a.x!))
  return side(a, b) * side(b, c) * side(a, c) / (2 * twice)
}))

describe('samplePath (the route of the line)', () => {
  const route = [at(900, 0), at(80, 700), at(1300, 1500), at(1250, 2600), at(500, 3300)]

  it('is a finite path whose length only grows', () => expectSound(samplePath(route, 100)))

  it('starts and ends on its waypoints and passes close to those between', () => {
    const s = samplePath(route, 100)
    expect(nearest(s, route[0]!)).toBeLessThan(1)
    expect(nearest(s, route.at(-1)!)).toBeLessThan(1)
    // the hand wanders, but by less than the 26 px it is allowed
    for (const p of route) expect(nearest(s, p)).toBeLessThan(26)
  })

  it('has no gaps the brush would have to jump', () => {
    const s = samplePath(route, 100)
    s.forEach((p, i) => { if (i) expect(Math.hypot(p.x - s[i - 1]!.x, p.y - s[i - 1]!.y)).toBeLessThan(12) })
  })

  it('works with two points, and with two points in the same place', () => {
    expectSound(samplePath([at(10, 0), at(10, 400)], 100))
    expectSound(samplePath([at(10, 50), at(10, 50)], 100))
    expectSound(samplePath([at(10, 50), at(10, 50), at(700, 900)], 100))
  })

  it('a loop crosses itself and still arrives', () => {
    const plain = [at(300, 0), at(600, 500), at(200, 1200)]
    const looped = plain.map((p, i) => (i === 1 ? { ...p, loop: true } : p))
    const s = samplePath(looped, 100)
    expectSound(s)
    expect(s.at(-1)!.s).toBeGreaterThan(samplePath(plain, 100).at(-1)!.s + 200)
    expect(s.some((p, i) => i > 0 && p.y < s[i - 1]!.y - 0.5)).toBe(true) // it goes back up
    expect(nearest(s, plain[2]!)).toBeLessThan(1)
  })

  it('in the margin it only wanders outwards, away from the words', () => {
    const W = 1000
    for (const [x, out] of [[960, 1], [40, -1]] as const) {
      const run = [at(x, 0), at(x, 1500), at(x, 3000), at(x, 4500)]
      const free = samplePath(run, 100), kept = samplePath(run, 100, W)
      expect(Math.min(...free.map(p => (p.x - x) * out))).toBeLessThan(-8)
      expect(Math.min(...kept.map(p => (p.x - x) * out))).toBeGreaterThan(-0.5)
      expect(Math.max(...kept.map(p => (p.x - x) * out))).toBeGreaterThan(8)
    }
    // out on the page nothing changes
    const middle = [at(500, 0), at(520, 1500), at(480, 3000)]
    expect(samplePath(middle, 100, W)).toEqual(samplePath(middle, 100))
  })

  it('on a phone it stays on the page beside the words, however wide the bends before and after', () => {
    // how far it goes past the points at the edge, and back over the words
    const beside = (W: number, phone = true, left = false) => {
      const edge = W * 0.97, run = [at(W * 0.6, 0), at(edge, W * 2), at(edge, W * 4), at(edge, W * 7), at(W * 0.6, W * 8)]
      const s = samplePath(left ? run.map(p => ({ ...p, x: W - p.x })) : run, W * 0.09, phone ? W : 0)
      const x = s.filter(p => p.y! > W * 2 && p.y! < W * 7).map(p => (left ? W - p.x! : p.x!) - edge)
      return { out: Math.max(...x), back: -Math.min(...x) }
    }
    for (const W of [320, 390, 767]) for (const left of [false, true]) {
      expect(beside(W, true, left).out, `${W} px, ${left ? 'left' : 'right'}`).toBeLessThan(W * 0.03) // that is all the margin there is
      expect(beside(W, true, left).back, `${W} px, ${left ? 'left' : 'right'}`).toBeLessThan(1)
    }
    // from 768 px up it swings as it always did
    expect(beside(768).out).toBeGreaterThan(768 * 0.03)
    // without the rule it would be gone
    expect(beside(390, false).out).toBeGreaterThan(390 * 0.03)
  })

  it('takes a point at 95 % for the edge, and goes by the layout, not by the width of the page', () => {
    const out = (x: number, width: number, phone?: boolean) => Math.max(...samplePath([at(width * 0.5, 0), at(width * x, 900), at(width * x, 1800), at(width * 0.5, 2700)], width * 0.09, width, phone).map(p => p.x)) - width * x
    // straight down through the points at the edge (all that is left is the tremble), a swing through those further in
    expect(out(0.95, 400)).toBeLessThan(10)
    expect(out(0.94, 400)).toBeGreaterThan(20)
    // a window of 775 px with a scrollbar: the page is 760 px wide, but laid out for a wide window
    expect(out(0.95, 760, true)).toBeLessThan(22)
    expect(out(0.95, 760, false)).toBeGreaterThan(40)
  })

  it('… and never so far out that the edge of the page cuts the brush', () => {
    for (const width of [320, 390, 767]) for (const share of [0.024, 0.03, 0.97, 0.976]) {
      const run = [0, 1500, 3000, 4500].map(y => at(width * share, y)), s = samplePath(run, width * 0.09, width, true)
      expect(Math.min(...s.map(p => Math.min(p.x, width - p.x))), `${share} of ${width}`).toBeGreaterThan(Math.max(5, width * 0.0092))
    }
  })

  it('has no knuckle on a phone where the tremble begins to go outwards only', () => {
    // a long slanted way out to the edge: how much its direction changes within some 12 px, away from both ends
    for (let late = 0; late <= 300; late += 60) {
      const s = samplePath([at(200, 0), at(200, 900 + late), at(740, 2700 + late), at(740, 3600 + late)], 69, 767).filter(p => p.y > 1200 + late && p.y < 2500 + late)
      const knuckle = Math.max(...s.slice(2, -2).map((b, i) => { const a = s[i]!, c = s[i + 4]!; return Math.abs(Math.atan2(c.y - b.y, c.x - b.x) - Math.atan2(b.y - a.y, b.x - a.x)) * 180 / Math.PI }))
      expect(knuckle, `degrees, ${late} px later`).toBeLessThan(3)
    }
  })

  it('but it leaves the logo in a round swing, up and over, though that is at the edge as well', () => {
    for (const W of [390, 412, 430]) {
      const s = samplePath([at(W * 0.9, 300), at(W * 0.957, 290), at(W * 0.966, 600), at(W * 0.966, 1000)], W * 0.09, W).filter(p => p.y! < 330)
      expect(sharpest(s), `${W} px`).toBeGreaterThan(4)
    }
  })

  it('swings into a clef near the edge of a phone, too', () => {
    for (const W of [320, 340, 360]) {
      const s = samplePath([at(W * 0.97, 0), at(W * 0.97, 500), at(W * 0.68, 700, { shape: 'clef', size: (64 + W * 0.15) * 1.4 }), at(W * 0.97, 1000)], W * 0.09, W)
      const start = s.findIndex(p => p.firm === 1)
      expect(sharpest(s.slice(start - 60, start + 3)), `${W} px`).toBeGreaterThan(9)
    }
  })

  it('stays round where it turns: the hand trembles on the long ways, not in a bend', () => {
    // the same turn after ways of different length: the tremble has a different phase in each
    for (const [W, r] of [[1440, 110], [844, 76], [390, 35]] as const) for (let run = 600; run < 1800; run += 100) {
      const turn = [at(W * 0.6, 0), at(W * 0.6, run), at(W * 0.35, run + W * 0.12), at(W * 0.6, run + W * 0.24), at(W * 0.6, run + W * 0.24 + 1500)]
      const bend = (sway: number) => sharpest(samplePath(turn, sway, W).filter(p => p.y > run && p.y < run + W * 0.24))
      expect(bend(r) / bend(0), `${W} px wide, after ${run} px`).toBeGreaterThan(0.7)
    }
    // … and there it does tremble
    const long = samplePath([at(500, 0), at(500, 1500), at(500, 3000)], 110).map(p => p.x)
    expect(Math.max(...long) - Math.min(...long)).toBeGreaterThan(20)
  })

  it('ties no two loops of quite the same size', () => {
    const s = samplePath([at(200, 0), ...[1, 2, 3, 4].map(n => at(n % 2 ? 900 : 200, n * 900, { loop: true })), at(900, 4500)], 100)
    // how far the line goes back up is the height of a loop
    const loops = [1, 2, 3, 4].map((n) => {
      const part = s.filter(p => p.y > n * 900 - 50 && p.y < n * 900 + 320)
      let low = -Infinity, back = 0
      for (const p of part) { low = Math.max(low, p.y); back = Math.max(back, low - p.y) }
      return back
    }).sort((a, b) => a - b)
    expect(loops[0]).toBeGreaterThan(60)
    loops.slice(1).forEach((h, i) => expect(h / loops[i]!).toBeGreaterThan(1.01))
    expect(loops.at(-1)! / loops[0]!).toBeLessThan(1.5)
  })

  it('a pen ending swells, full of ink, into the first stroke of the logo', () => {
    const end = at(200, 1400, { pen: 1.6 })
    const s = samplePath([at(800, 0), at(230, 1200), end], 100)
    expectSound(s)
    expect(s.at(-1)!.w).toBeCloseTo(1.6, 1)
    expect(s.at(-1)!.solid).toBeCloseTo(1, 1)
    expect(s[0]).toMatchObject({ w: 1, solid: 0 })
    expect(nearest(s, end)).toBeLessThan(1)
  })

  it('carries the tone of the ground from point to point', () => {
    const s = samplePath([at(0, 0), at(0, 600, { tone: 1 })], 100)
    expect(s[0]!.tone).toBe(0)
    expect(s.at(-1)!.tone).toBeCloseTo(1)
  })
})

describe('shapes (a cross and notes, written by the line itself)', () => {
  const names = Object.keys(SHAPES) as ShapeName[]
  const H = 200
  const along = (shape: ShapeName, from = 900, to = 900) => samplePath([at(from, 0), at(600, 600, { shape, size: H }), at(to, 1200)], 100)
  const written = (s: Samples) => s.filter(p => p.firm === 1)
  /** How far the brush moves to make each sample: from the one before it, or before that where two pens write. */
  const strides = (s: Samples) => s.slice(1).map(p => Math.hypot(p.x - s[p.from]!.x, p.y - s[p.from]!.y))
  const ends = (s: Samples) => { const at = s.flatMap((p, i) => (p.firm === 1 ? [i] : [])); return [at[0]!, at.at(-1)!] as const }
  /** Where the brush presses, not where the pen only travels. */
  const inked = (s: Samples) => written(s).filter(p => p.hw > H * 0.015)
  const span = (s: Samples, k: 'x' | 'y') => { const v = s.map(p => p[k]); return [Math.min(...v), Math.max(...v)] as const }

  it.each(names)('%s: one unbroken line runs into it, writes it and runs on', (name) => {
    for (const from of [100, 900]) for (const to of [100, 900]) {
      const s = along(name, from, to)
      expectSound(s)
      expect(Math.max(...strides(s))).toBeLessThan(12)
      expect(nearest(s, at(from, 0))).toBeLessThan(1)
      expect(nearest(s, at(to, 1200))).toBeLessThan(1)
      // the shape is in one piece, and the line is itself again well before and after it
      const [first, last] = ends(s)
      expect(s.slice(first, last + 1).every(p => p.firm === 1)).toBe(true)
      expect(s[0]!.firm).toBe(0)
      expect(s.at(-1)!.firm).toBe(0)
    }
  })

  it.each(names)('%s stands where it is put and is as tall as asked', (name) => {
    const [top, bottom] = span(inked(along(name)), 'y')
    expect(Math.abs((top + bottom) / 2 - 600)).toBeLessThan(H * 0.08)
    expect(bottom - top).toBeGreaterThan(H * 0.8)
    expect(bottom - top).toBeLessThan(H * 1.12)
  })

  it('the cross is a Latin cross: upright, arms of one length, well above the middle', () => {
    const s = inked(along('cross'))
    const [left, right] = span(s, 'x'), [top, bottom] = span(s, 'y')
    const arm = s.filter(p => p.x < left + 5 || p.x > right - 5)
    const beam = arm.reduce((n, p) => n + p.y, 0) / arm.length
    expect((left + right) / 2).toBeCloseTo(600, -1)
    expect((right - left) / (bottom - top)).toBeGreaterThan(0.55)
    expect((right - left) / (bottom - top)).toBeLessThan(0.72)
    expect((beam - top) / (bottom - top)).toBeGreaterThan(0.25)
    expect((beam - top) / (bottom - top)).toBeLessThan(0.36)
    // nothing slants: every pressed point is on the upright or on the beam
    for (const p of s) expect(Math.min(Math.abs(p.x - 600), Math.abs(p.y - beam))).toBeLessThan(H * 0.05)
    // the arms end blunt: the brush keeps its direction where the pen turns back
    for (const p of arm) expect(Math.abs(p.ny)).toBeGreaterThan(0.8)
  })

  it('filled heads are pressed, an open one is not; a pair has two', () => {
    const heads = (name: ShapeName) => {
      let n = 0, on = false
      for (const p of written(along(name))) { const now = p.hw > H * 0.07; if (now && !on) n++; on = now }
      return n
    }
    expect({ quarter: heads('quarter'), eighth: heads('eighth'), pair: heads('pair'), half: heads('half') }).toEqual({ quarter: 1, eighth: 1, pair: 2, half: 0 })
  })

  it('the duet: the line divides at the top right, both sides come down level, and it goes on from the foot of the right one', () => {
    const s = along('duet')
    const first = s.findIndex(p => p.pens === 2), last = first + s.filter(p => p.pens === 2).length - 1
    const both = s.slice(first, last + 1), left = both.filter(p => p.second), right = both.filter(p => !p.second)
    expect(s.filter(p => p.second)).toEqual(left)
    // they part at the top right corner …
    const corner = s[left[0]!.from]!
    expect(corner.x).toBeGreaterThan(600 + H * 0.2)
    expect(corner.y).toBeLessThan(600 - H * 0.42)
    // … and from the end of the beam on neither gets ahead of the other
    let l = corner, r = corner
    for (const p of both) {
      if (p.second) l = p
      else r = p
      if (l.x < 600 - H * 0.2 && p.y < 600 + H * 0.3) expect(Math.abs(l.y - r.y)).toBeLessThan(4)
    }
    // each ends in a head of its own, and the line leaves to the right, below the right one
    const press = (side: Samples) => side.filter(p => p.hw > H * 0.07)
    expect(Math.max(...press(left).map(p => p.x))).toBeLessThan(Math.min(...press(right).map(p => p.x)))
    const after = s.slice(last + 1)
    expect(after[0]!.pens).toBe(1)
    expect(s[after[0]!.from]).toBe(right.at(-1))
    expect(Math.min(...after.map(p => p.x))).toBeGreaterThan(Math.max(...press(left).map(p => p.x)))
    // it waits for nothing: every bit is due when the reader gets there
    const { due } = plan(s, 3, 1000, 800, 1e6)
    let m = -Infinity
    both.forEach((p, i) => { m = Math.max(m, p.y); expect(Math.abs(due[first + i]! - m)).toBeLessThan(H * 0.15) })
  })

  it.each(names.filter(n => n !== 'duet'))('%s: waits until enough of it can be seen, then may be written in one go', (name) => {
    const s = along(name)
    const { due } = plan(s, 3, 1000, 800, 1e6)
    const [first, last] = ends(s)
    const [top, bottom] = span(written(s), 'y')
    expect(headFor(due, top + (bottom - top) * 0.4)).toBeLessThanOrEqual(first)
    // (or when the line gets there: into the clef it comes half-way down)
    expect(headFor(due, Math.max(top + (bottom - top) * 0.46, s[first]!.y))).toBeGreaterThan(last)
  })
})

describe('createLine', () => {
  it('reads shapes from the page and stays hidden from screen readers', () => {
    const host = document.createElement('div')
    host.innerHTML = '<i data-way="90"></i><i data-way="50 cross:1.2" data-way-s="50 loop"></i><i data-way="90"></i>'
    host.getBoundingClientRect = () => new DOMRect(0, 0, 1000, 2000)
    Array.from(host.children, (el, i) => { el.getBoundingClientRect = () => new DOMRect(0, i * 800, 1, 1) })
    const line = createLine(host, () => true)
    line.measure()
    expect(host.querySelector('.way-line')!.getAttribute('aria-hidden')).toBe('true')
    expect(() => line.frame(0, 800, 16)).not.toThrow()
    line.destroy()
    // full motion; a frame may carry a time a little in the past
    const moving = createLine(host, () => false)
    moving.measure()
    for (const dt of [16, -5, -5, 0, 64, 16]) expect(() => moving.frame(300, 800, dt)).not.toThrow()
    moving.destroy()
    expect(host.querySelector('.way-line')).toBeNull()
  })

  describe('takes the points and the rules of the layout it stands in', () => {
    afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals() })
    /** From where to where across the page its sheets reach, %. `layout`: how wide the window is for the style sheets, `text`: the reader’s usual text size. */
    function sheets(marks: string[], layout: number, innerWidth: number, page: number, text = 16) {
      vi.stubGlobal('matchMedia', (query: string) => ({ matches: layout >= Number(/^\(min-width: (\d+)rem\)$/.exec(query)![1]) * text }))
      vi.stubGlobal('innerWidth', innerWidth)
      vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => new Proxy({}, { get: () => () => {}, set: () => true }) as never)
      const host = document.createElement('div')
      host.innerHTML = marks.map(m => `<i data-way="${m}" data-way-s="97"></i>`).join('')
      host.querySelectorAll('i').forEach((el, i) => { el.getBoundingClientRect = () => new DOMRect(0, i * 900, 1, 1) })
      host.getBoundingClientRect = () => new DOMRect(0, 0, page, 3000)
      const line = createLine(host, () => true)
      line.measure()
      line.frame(0, 3000, 16)
      const found = Array.from(host.querySelectorAll('canvas'), c => [parseFloat(c.style.left), parseFloat(c.style.left) + parseFloat(c.style.width)] as const)
      line.destroy()
      expect(found.length).toBeGreaterThan(3)
      return found
    }

    it.each([
      ['a phone', 390, 390, 390, 97],
      ['the widest layout for phones', 767, 767, 767, 97],
      ['the narrowest wide one', 768, 768, 768, 10],
      ['a wide one, though the page beside its scrollbar is narrower than 768 px', 775, 775, 760, 10],
      ['one for phones with a scrollbar', 767, 767, 752, 97],
      ['a tablet, enlarged with two fingers: Safari then calls the window narrower than it is', 820, 745, 820, 10],
      ['one for phones, 959 px at a zoom of 125 %: between two whole numbers', 767.2, 767, 767.2, 97],
      ['one for phones on a laptop whose reader has chosen larger text', 959, 959, 959, 97, 20],
      ['the narrowest wide one with larger text', 960, 960, 960, 10, 20],
    ])('%s', (_, layout, innerWidth, page, at, text?: number) => {
      for (const [left, right] of sheets(['10', '10', '10', '10'], layout, innerWidth, page, text)) expect(Math.abs((left + right) / 2 - at)).toBeLessThan(6)
    })

    it('asks what every style sheet asks: the layout changes at 48rem, never at a number of px', () => {
      const styles = readdirSync('src', { recursive: true, encoding: 'utf8' }).filter(file => /\.(vue|css)$/.test(file) && !/RibbonNav|RunningHead|TurnCorners/.test(file)) // (those three are left over from the old design, on no page)
      const asks = (file: string) => readFileSync(`src/${file}`, 'utf8').match(/@media[^{]*width[^{]*/g) ?? []
      expect(styles.flatMap(file => asks(file).filter(rule => /\dpx/.test(rule)).map(rule => `${file}: ${rule}`))).toEqual([])
      // Whoever gives the line other points on phones lays the words out anew at this very width.
      const both = styles.filter(file => readFileSync(`src/${file}`, 'utf8').includes('data-way-s') && asks(file).length)
      expect(both.length).toBeGreaterThan(10)
      expect(both.filter(file => !asks(file).some(rule => /\((min-width: 48|max-width: 47\.99)rem\)/.test(rule)))).toEqual([])
    })

    it('swings through a point at the edge in a wide layout, however narrow the page beside its scrollbar', () => {
      expect(Math.max(...sheets(['50', '95', '95', '50'], 775, 775, 760).map(([, right]) => right))).toBe(100)
    })
  })
})

describe('the pen keeps up with the reader', () => {
  const VH = 800, W = 1000
  /** A page with everything on it: long ways across, a loop, shapes from both sides, and the logo at the end. */
  const route = [
    at(900, 100), at(960, 1100), at(80, 1500), at(60, 2300), at(700, 2700, { shape: 'cross', size: 220 }), at(960, 3300), at(500, 3800, { loop: true }),
    at(960, 4300), at(860, 5000, { shape: 'duet', size: 220 }), at(960, 5600), at(300, 6100, { shape: 'clef', size: 220 }), at(40, 6700), at(300, 7300, { pen: 1.6 }),
  ]
  const s = samplePath(route, 90, W)
  const PAGE = 7600, END = PAGE - VH * (1 - EYE) - 28
  const when = plan(s, 3, W, VH, END, 7250)
  const [lowest] = [s.map((m => (p: { y: number }) => (m = Math.max(m, p.y)))(-Infinity))]
  /** Where on the screen the ink ends: 0 = its top, 1 = its lower edge. */
  const front = (head: number, top: number) => (lowest[Math.max(0, Math.min(s.length, Math.round(head)) - 1)]! - top) / VH
  const rest = (head: number, top: number, ms = 5000) => { for (let t = 0; t < ms; t += 16) head = follow(when, head, top, VH, 0, 16); return head }

  it('has a place for every bit, in order', () => {
    for (const k of ['due', 'must', 'rest'] as const) for (let i = 1; i < s.length; i++) expect(when[k][i]!, `${k} ${i}`).toBeGreaterThanOrEqual(when[k][i - 1]!)
    for (let i = 0; i < s.length; i++) expect(when.must[i]!).toBeGreaterThanOrEqual(when.due[i]!)
    expect(when.due.at(-1)!).toBeLessThanOrEqual(END) // the whole line can be written before the page ends
  })

  it('rests near the lower edge of the screen', () => {
    for (const top of [1100, 1200, 1300]) expect(Math.abs(front(rest(0, top), top) - EYE)).toBeLessThan(0.02)
    // anywhere: a shape or the logo may keep it waiting, a long way across lets it set off early
    for (let top = 0; top < PAGE - VH; top += 50) {
      const at = front(headFor(when.due, top + VH * EYE), top)
      expect(at, `at ${top}`).toBeGreaterThan(0.66)
      expect(at, `at ${top}`).toBeLessThan(1.15)
    }
  })

  it.each([300, 900, 1800, 4000, 8000])('at %i px a second it is never far above that edge', (speed) => {
    let head = rest(0, 0), low = 1
    for (let top = 0; top < PAGE - VH; top += speed * 0.016) {
      head = follow(when, head, top, VH, speed * 0.016, 16)
      if (top < 7250 - VH) low = Math.min(low, front(head, top))
    }
    expect(low).toBeGreaterThan(0.66)
    expect(rest(head, PAGE - VH)).toBe(s.length)
  })

  it('is there at once after a jump', () => {
    expect(front(follow(when, 100, 3500, VH, 3400, 16), 3500)).toBeGreaterThan(0.7)
  })

  it('writes the first stroke at its own pace while nobody scrolls', () => {
    const all = headFor(when.due, VH * EYE)
    expect(rest(0, 0, 60)).toBeLessThan(all * 0.4)
    expect(rest(0, 0, 200)).toBeLessThan(all * 0.75)
    expect(rest(0, 0, 2500)).toBe(all)
    // and does not jump ahead when somebody does
    expect(follow(when, 5, 8, VH, 8, 16)).toBeLessThan(all * 0.4)
  })

  it('never goes backwards by itself, not even when a frame carries a time in the past', () => {
    for (const dt of [-40, -3, 0]) expect(follow(when, 100, 900, VH, 0, dt)).toBeGreaterThanOrEqual(100)
  })

  it('writes a shape by itself, with care, once the reader rests', () => {
    const first = s.findIndex(p => p.firm === 1), last = first + s.slice(first).findIndex(p => p.firm < 1)
    const top = when.due[first]! + 1 - VH * EYE
    let head = first, ms = 0
    for (; head < last && ms < 5000; ms += 16) head = follow(when, head, top, VH, 0, 16)
    expect(ms).toBeGreaterThan(400)
    expect(ms).toBeLessThan(2500)
  })

  it('takes back only ink that has left the screen when the reader goes up', () => {
    let head = rest(0, 4400)
    for (let top = 4400; top > 0; top -= 30) {
      const next = follow(when, head, top, VH, -30, 16)
      for (let i = Math.ceil(next); i < head; i++) expect(s[i]!.y, `bit ${i} at ${top}`).toBeGreaterThan(top + VH)
      head = next
    }
    expect(head).toBeLessThan(headFor(when.due, VH * 1.1) + 64)
  })
})

describe('headFor (how far the brush may be)', () => {
  const maxY = Float32Array.from([0, 10, 10, 10, 20, 35])
  it('finds the furthest sample above the reader’s eye', () => {
    expect(headFor(maxY, -1)).toBe(0)
    expect(headFor(maxY, 0)).toBe(1)
    expect(headFor(maxY, 10)).toBe(4)
    expect(headFor(maxY, 34)).toBe(5)
    expect(headFor(maxY, 9999)).toBe(6)
    expect(headFor(new Float32Array(0), 50)).toBe(0)
  })
})

describe('passage (progress of an element through the screen)', () => {
  // A box 200 tall, 1000 down the page; the screen is 800 tall. "1,0" = enters at the bottom, leaves at the top.
  const p = (scroll: number, from = 1, to = 0) => passage(1000, 200, scroll, 800, from, to)
  it('runs from 0 to 1 and never beyond', () => {
    expect(p(0)).toBe(0)
    expect(p(200)).toBe(0)
    expect(p(700)).toBeCloseTo(0.5)
    expect(p(1200)).toBe(1)
    expect(p(5000)).toBe(1)
  })
  it('respects its marks', () => {
    expect(p(600, 0.5, 0.5)).toBe(0)
    expect(p(700, 0.5, 0.5)).toBeCloseTo(0.5)
    expect(p(800, 0.5, 0.5)).toBe(1)
  })
  it('is a plain switch when there is no distance to cover', () => {
    expect(passage(1000, 0, 599, 800, 0.5, 0.5)).toBe(0)
    expect(passage(1000, 0, 600, 800, 0.5, 0.5)).toBe(1)
    expect(passage(1000, 10, 700, 800, 0.2, 0.9)).toBe(0)
    expect(passage(1000, 10, 900, 800, 0.2, 0.9)).toBe(1)
  })
})

describe('squeeze (the logo is written before the page ends)', () => {
  it('keeps the order and brings the last ink inside the page', () => {
    const y = Float32Array.from([0, 500, 900, 1000, 1400, 2000])
    squeeze(y, 800, 1200)
    expect(Array.from(y.slice(0, 2))).toEqual([0, 500])
    expect(y.at(-1)).toBeCloseTo(1200)
    for (let i = 1; i < y.length; i++) expect(y[i]!).toBeGreaterThan(y[i - 1]!)
  })
  it('leaves a line that already fits alone', () => {
    const y = Float32Array.from([0, 10, 20])
    squeeze(y, 5, 20)
    expect(Array.from(y)).toEqual([0, 10, 20])
  })
})

describe('createReveals', () => {
  it('arms only what is still to come, not what the reader has passed', () => {
    vi.stubGlobal('IntersectionObserver', class { observe() {} unobserve() {} disconnect() {} })
    const root = document.createElement('div')
    const at = (top: number) => {
      const el = root.appendChild(document.createElement('p'))
      el.dataset.reveal = 'rise'
      el.getBoundingClientRect = () => new DOMRect(0, top, 100, 100)
      return el
    }
    const els = [at(-900), at(-50), at(200), at(window.innerHeight + 300)]
    const armed = () => els.map(el => el.classList.contains('is-armed'))
    const reveals = createReveals(() => false)
    reveals.scan(root, false)
    expect(armed()).toEqual([false, false, false, true])
    reveals.scan(root, true) // under the painted page turn
    expect(armed()).toEqual([false, true, true, true])
    vi.unstubAllGlobals()
  })
})

describe('the sheets (every short length of the line has a small canvas of its own)', () => {
  afterEach(() => { vi.restoreAllMocks() })

  /** A tall page with the line down one side, and canvases that only count: how much ink each has got, and how often one was wiped. */
  function page(calm: boolean) {
    const tall = 6000
    const ink = new Map<HTMLCanvasElement, number>()
    const seen = { wiped: 0 }
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (this: HTMLCanvasElement) {
      const nothing = () => {}
      return {
        setTransform: nothing, resetTransform: nothing, save: nothing, restore: nothing, beginPath: nothing, moveTo: nothing, stroke: nothing,
        lineTo: () => ink.set(this, (ink.get(this) ?? 0) + 1),
        clearRect: () => { seen.wiped++; ink.set(this, 0) },
      }
    } as never)
    const host = document.createElement('div')
    host.innerHTML = '<i data-way="90"></i>'.repeat(4)
    const put = (y: number) => host.querySelectorAll('i').forEach((el, i) => { el.getBoundingClientRect = () => new DOMRect(0, y + (i * tall) / 3, 1, 1) })
    host.getBoundingClientRect = () => new DOMRect(0, 0, 1000, tall)
    put(0)
    const line = createLine(host, () => calm)
    line.measure()
    return { line, ink, seen, put, canvases: () => Array.from(host.querySelectorAll('canvas')) }
  }
  const total = (ink: Map<HTMLCanvasElement, number>) => Array.from(ink.values()).reduce((n, v) => n + v, 0)
  const top = (c: HTMLCanvasElement) => parseFloat(c.style.top), bottom = (c: HTMLCanvasElement) => top(c) + parseFloat(c.style.height)

  it('no ink is painted twice, and no sheet lies on the page without ink', () => {
    const once = page(true)
    once.line.frame(0, 6000, 16) // a window as tall as the page: everything can be seen
    const all = total(once.ink)
    expect(once.canvases().length).toBeGreaterThan(20)
    vi.restoreAllMocks()
    const { line, ink, seen, canvases } = page(false)
    for (let i = 0; i < 60; i++) line.frame(1 - EYE * 6000, 6000, 16) // only the very first sample is in reach: no stroke yet
    expect(canvases()).toEqual([])
    for (let y = 0; y < 9000; y += 12) {
      line.frame(y, 6000, 16)
      for (const c of canvases()) expect(ink.get(c)).toBeGreaterThan(0)
    }
    expect(total(ink)).toBe(all)
    expect(seen.wiped).toBe(0)
    // later ink lies on top
    canvases().forEach((c, i, list) => { if (i) expect(top(c)).toBeGreaterThan(top(list[i - 1]!)) })
  })

  it('what can be seen is painted at once, the rest one sheet after the other', () => {
    const { line, canvases } = page(true)
    expect(line.frame(3000, 800, 16)).toBe(true)
    const first = canvases()
    let y = 3000 // no gap anywhere on the screen
    for (const c of first) if (top(c) <= y) y = Math.max(y, bottom(c))
    expect(y).toBeGreaterThan(3800)
    let frames = 0
    while (frames < 99 && line.frame(3000, 800, 16)) expect(canvases().length - first.length).toBeLessThanOrEqual(++frames)
    expect(frames).toBeGreaterThan(1)
    expect(frames).toBeLessThan(20)
    // far away from the reader nothing is kept
    line.frame(0, 800, 16)
    for (const c of canvases()) expect(top(c)).toBeLessThan(800 * 2.6)
  })

  it('going back up wipes only the sheet where the brush stands', () => {
    const { line, seen } = page(false)
    for (let i = 0; i < 400; i++) line.frame(3000, 800, 16)
    let y = 3000
    while (y > 1000) { const before = seen.wiped; line.frame(y -= 30, 800, 16); expect(seen.wiped - before).toBeLessThanOrEqual(1) }
    expect(seen.wiped).toBeGreaterThan(5) // (the pen takes its ink back a good piece at a time)
  })

  it('nothing moved: nothing to do. Something moved: the old ink stays until the new is there', () => {
    const { line, ink, canvases, put } = page(true)
    for (let i = 0; i < 30; i++) line.frame(2000, 800, 16)
    const before = canvases(), painted = total(ink)
    line.measure()
    line.frame(2000, 800, 16)
    expect(canvases()).toEqual(before)
    expect(total(ink)).toBe(painted)
    put(40)
    line.measure()
    expect(canvases()).toEqual(before)
    line.frame(2000, 800, 16)
    expect(canvases().length).toBeGreaterThan(3)
    expect(canvases().filter(c => before.includes(c))).toEqual([])
  })
})

describe('cutSheets', () => {
  it('cuts only where strokes begin anyway, and never while two pens are at work', () => {
    const path = columns([at(900, 0), at(600, 1600, { shape: 'duet', size: 260 }), at(900, 3000)], 100)
    const cuts = cutSheets(path)
    expect(cuts[0]).toBe(0)
    expect(cuts.at(-1)).toBe(path.length)
    expect(cuts.length).toBeGreaterThan(8)
    cuts.slice(1, -1).forEach((c, i) => {
      expect(c % 24).toBe(0)
      expect(path.pens[c]).toBe(1)
      expect(path.s[c] - path.s[cuts[i]!]).toBeGreaterThanOrEqual(240)
    })
    expect(cutSheets(columns([at(10, 50), at(10, 60)], 100)).length).toBe(2)
  })
})

describe('pixelEdge (where a sheet may begin and end)', () => {
  it('finds an edge that canvas, page and screen have in common', () => {
    for (const ratio of [1, 1.1, 1.25, 1.5, 1.75, 2, 2.2, 2.625, 3]) {
      const size = 1 / Math.min(ratio, 1.75)
      for (const v of [0, 0.4, 13.2, 777.7]) for (const dir of [1, -1] as const) {
        const n = pixelEdge(v, dir, size, ratio), whole = (x: number) => Math.abs(x - Math.round(x))
        expect((n - v) * dir).toBeGreaterThanOrEqual(0)
        expect(Math.abs(n - v)).toBeLessThan(41)
        expect(whole(n)).toBe(0)
        expect(whole(n * size), `px at ${ratio}`).toBeLessThan(0.011)
        expect(whole(n * size * ratio), `screen pixels at ${ratio}`).toBeLessThan(0.011)
      }
    }
  })
})

describe('noise (the bristles)', () => {
  it('is always the same, soft, and between 0 and 1', () => {
    const plain = (x: number, seed: number) => {
      const h = (n: number) => { const v = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453; return v - Math.floor(v) }
      const i = Math.floor(x), f = x - i
      return h(i) + (h(i + 1) - h(i)) * (f * f * (3 - 2 * f))
    }
    for (let x = 0, last = noise(0, 7); x < 40; x += 0.05) {
      const v = noise(x, 7)
      expect(v).toBe(plain(x, 7))
      expect(Math.abs(v - last)).toBeLessThan(0.08)
      last = v
    }
  })
})

describe('stepsReached (a pinned scene that goes on step by step)', () => {
  it('counts from none to all of them, each a little after its place begins', () => {
    expect(stepsReached(0, 5)).toBe(0)
    expect(stepsReached(0.02, 5)).toBe(0)
    expect(stepsReached(0.03, 5)).toBe(1)
    expect(stepsReached(0.22, 5)).toBe(1)
    expect(stepsReached(0.23, 5)).toBe(2)
    expect(stepsReached(1, 5)).toBe(5)
    expect(stepsReached(-1, 5)).toBe(0)
    expect(stepsReached(2, 5)).toBe(5)
  })
})

describe('hourOf (what the hour does to the sky)', () => {
  it('… and its horizon lies where the style sheets take it to be: the first words on a phone stand right above it', () => {
    expect(+/--horizon: ([\d.]+)/.exec(readFileSync('src/assets/styles/tokens.css', 'utf8'))![1]!).toBeCloseTo(1 - FAR, 6)
  })
  it('knows its colours at half past five, at nine and in between', () => {
    expect(hourOf(0).top).toEqual([0.016, 0.045, 0.105])
    expect(hourOf(0.25).hor!.map(v => +v.toFixed(6))).toEqual([0.95, 0.43, 0.2])
    expect(hourOf(1).top!.map(v => +v.toFixed(6))).toEqual([0.36, 0.66, 0.86])
    hourOf(0.375).low!.forEach((v, i) => expect(v).toBeCloseTo([0.685, 0.445, 0.35][i]!))
  })
  it('has stars only before dawn and rays only between dawn and full day', () => {
    const at = (d: number) => { const [, rays, stars] = hourOf(d).q!; return { rays: rays! > 0, stars: stars! > 0 } }
    expect(at(0.1)).toEqual({ rays: false, stars: true })
    expect(at(0.2)).toEqual({ rays: true, stars: true })
    expect(at(0.5)).toEqual({ rays: true, stars: false })
    expect(at(1)).toEqual({ rays: false, stars: false })
  })
  it('is a finite number at every hour, wherever the pointer is', () => {
    for (let d = 0; d <= 1; d += 0.01) for (const v of Object.values(hourOf(d, d * 2 - 1)).flat()) expect(Number.isFinite(v)).toBe(true)
  })
  it('moves in small steps: nothing jumps while the reader scrolls', () => {
    for (let d = 0; d < 0.995; d += 0.005) {
      const a = Object.values(hourOf(d)).flat(), b = Object.values(hourOf(d + 0.005)).flat()
      a.forEach((v, i) => expect(Math.abs(v - b[i]!)).toBeLessThan(0.08))
    }
  })
})

describe('grain (of the sun’s rays, worked out once)', () => {
  it('is a row of chance: every value from 0 to 1 is in it, and none twice in a row', () => {
    const row = grain()
    expect(row).toHaveLength(1024 * 4)
    const values = Array.from({ length: 1024 }, (_, j) => (row[j * 4]! + row[j * 4 + 1]! / 255) / 255)
    expect(Math.min(...values)).toBeLessThan(0.01)
    expect(Math.max(...values)).toBeGreaterThan(0.99)
    expect(values.reduce((a, b) => a + b) / 1024).toBeCloseTo(0.5, 1)
    for (let j = 1; j < 1024; j++) expect(values[j]).not.toBe(values[j - 1])
  })
})

describe('createGl (what the sky and the page turn are painted with)', () => {
  afterEach(() => { vi.restoreAllMocks() })

  it('hands one to four numbers to the shader in use, each time to the place of that name', () => {
    const sent: unknown[] = []
    let programs = 0
    const does: Record<string, (...given: unknown[]) => unknown> = { createProgram: () => `shader ${programs++}`, getUniformLocation: (program, name) => `${name} of ${program}` }
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => new Proxy({}, {
      get: (_, key: string) => does[key] ?? ((...given: unknown[]) => { if (key.startsWith('uniform')) sent.push([key, ...given]); return {} }),
    }) as never)
    const painter = createGl(document.createElement('canvas'), ['', ''], {}, () => {})!
    painter.use(0)
    painter.set('hour', .5)
    painter.set('size', 640, 360)
    painter.use(1)
    painter.set('hour', .7)
    painter.set('sun', 1, 2, 3)
    painter.set('ink', 1, 2, 3, 4)
    expect(sent).toEqual([
      ['uniform1fv', 'hour of shader 0', [.5]],
      ['uniform2fv', 'size of shader 0', [640, 360]],
      ['uniform1fv', 'hour of shader 1', [.7]],
      ['uniform3fv', 'sun of shader 1', [1, 2, 3]],
      ['uniform4fv', 'ink of shader 1', [1, 2, 3, 4]],
    ])
  })
})

describe('createPace (how finely the sky is painted on this machine)', () => {
  interface Machine { hz?: number; /** graphics time, ms: one paint of the sky at its best, and the rest of the page */ sky?: number | ((t: number) => number); page?: number; /** time in script and layout, ms */ script?: (t: number) => number; seconds?: number; start?: number; excuse?: number; /** the chip has said what a paint costs: at rest its clock is slow, so it says too much */ asked?: boolean }
  /** A display that waits for the next beat, and a graphics chip that may be one frame behind. Late: share of frames after the first two seconds, %. */
  function run({ hz = 60, sky = 2, page = 3, script = () => 3, seconds = 30, start = 0, excuse = 0, asked = false }: Machine) {
    const pace = createPace(start), beat = 1000 / hz
    const levels: number[] = []
    let t = 0, chip = 0, painted = -1e9, late = 0, frames = 0
    pace.excuse(excuse)
    if (asked) pace.cost((typeof sky === 'number' ? sky : sky(0)) * 2.5 + 1.5)
    while (t < seconds * 1000) {
      const { scale, every } = LEVELS[pace.level]!
      const paint = t - painted >= every
      if (paint) painted = t
      const cost = typeof sky === 'number' ? sky : sky(t)
      chip = Math.max(chip, t + script(t)) + page + (paint ? cost * (scale / LEVELS[0].scale) ** 2 : 0)
      let next = t + beat
      while (next < t + script(t) || next < chip - beat) next += beat
      pace.frame(next - t)
      if (t > 2000) { frames++; if (next - t > Math.max(21, beat * 1.4)) late++ }
      if (levels.at(-1) !== pace.level) levels.push(pace.level)
      t = next
    }
    return { level: pace.level, levels, late: (late / frames) * 100 }
  }
  let seed = 1
  const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647

  it('paints ever fewer pixels, ever more seldom', () => {
    LEVELS.forEach((l, i) => { if (i) { expect(l.scale).toBeLessThan(LEVELS[i - 1]!.scale); expect(l.every).toBeGreaterThanOrEqual(LEVELS[i - 1]!.every) } })
  })
  it('leaves a machine that keeps up alone, however fast its display', () => {
    for (const hz of [60, 75, 90, 120, 144]) expect(run({ hz }).levels).toEqual([0])
  })
  it('does not mind hiccups: loading, a tile that opens, a page that turns', () => {
    expect(run({ script: t => (t % 1000 < 34 ? 28 : 4) }).levels).toEqual([0])
    expect(run({ script: () => (chance() < 0.04 ? 45 : 3) }).levels).toEqual([0])
    expect(run({ excuse: 1500, script: t => (t < 1400 && chance() < 0.5 ? 40 : 3) }).levels).toEqual([0])
  })
  it('steps down quickly where the sky is too much, and the frames are on time again', () => {
    for (const sky of [40, 60, 90, 140]) {
      const r = run({ sky })
      expect(r.level).toBeGreaterThan(0)
      expect(r.late, `${sky} ms a paint`).toBeLessThan(3)
    }
    // even when it is only a little too much: every third frame late
    expect(run({ sky: 14, page: 12 }).late).toBeLessThan(3)
  })
  it('takes no more than it must: a chip half as fast as needed loses one step, not three', () => {
    expect(run({ sky: 40 }).level).toBe(1)
  })
  it('goes back up when the sky was not the reason', () => {
    const r = run({ script: () => (chance() < 0.5 ? 22 : 12) })
    expect(r.level).toBe(0)
    expect(Math.max(...r.levels)).toBe(1)
  })
  it('takes 30 frames a second for normal on a phone that saves power', () => {
    const r = run({ hz: 30, seconds: 60 })
    expect(r.levels).toEqual([0, 1, 0]) // one try, and never again
  })
  it('comes back up when the trouble is over', () => {
    const r = run({ sky: t => (t < 5000 ? 60 : 3), seconds: 60 })
    expect(Math.max(...r.levels)).toBeGreaterThan(0)
    expect(r.level).toBe(0)
  })
  it('never goes above the level it was started at', () => {
    expect(run({ start: LEVELS.length - 1 }).levels).toEqual([LEVELS.length - 1])
  })
  it('never blames a sky that the chip paints with ease, whatever else holds the page up', () => {
    const bursts = (t: number) => (t % 4000 < 250 ? 30 : 4)
    expect(run({ script: bursts, asked: true, seconds: 120 }).levels).toEqual([0])
    expect(run({ script: () => (chance() < 0.5 ? 22 : 12), asked: true }).levels).toEqual([0])
    expect(run({ hz: 30, asked: true, seconds: 60 }).levels).toEqual([0])
    // a chip with less to spare: no further than to where it is easy
    expect(Math.max(...run({ sky: 5, script: bursts, asked: true, seconds: 120 }).levels)).toBeLessThanOrEqual(1)
  })
  it('starts where a weak chip can keep up, once it has said what a paint costs, and does not try what cannot be', () => {
    for (const sky of [44, 90, 140]) {
      const r = run({ sky, asked: true, seconds: 120 })
      expect(r.levels[0]).toBeGreaterThan(0)
      expect(r.levels).not.toContain(0)
      expect(r.late, `${sky} ms a paint`).toBeLessThan(1)
    }
  })
  it('goes back up at once when it was wrong about the sky', () => {
    const pace = createPace()
    for (let i = 0; i < 8; i++) pace.frame(34)
    expect(pace.level).toBeGreaterThan(0)
    pace.cost(2)
    expect(pace.level).toBe(0)
  })
  it('asks again when frames are late although the sky was cheap', () => {
    const pace = createPace()
    expect(pace.unsure).toBe(true)
    pace.cost(2)
    expect(pace.unsure).toBe(false)
    for (let i = 0; i < 8; i++) pace.frame(34)
    expect(pace).toMatchObject({ level: 0, unsure: true })
    pace.cost(90) // the phone has got hot
    expect(pace.level).toBeGreaterThan(0)
    expect(pace.unsure).toBe(false)
  })
  it('asks again after a while when the chip had said that more could not be: it may just have been busy', () => {
    const pace = createPace()
    pace.cost(90)
    const { level } = pace
    expect(level).toBeGreaterThan(0)
    for (let i = 0; i < 60 * 25; i++) pace.frame(1000 / 60)
    expect(pace).toMatchObject({ level, unsure: true })
    pace.cost(1) // at this level: some 4 ms at the best one
    expect(pace.level).toBe(0)
  })
})
