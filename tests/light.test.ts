import { describe, expect, it, vi } from 'vitest'
import { createLine, samplePath, type Pt } from '@/light/line'
import { EYE, follow, headFor, plan, squeeze } from '@/light/pen'
import { createReveals, passage } from '@/light/reveal'
import { SHAPES, type ShapeName } from '@/light/shapes'

const at = (x: number, y: number, more: Partial<Pt> = {}): Pt => ({ x, y, tone: 0, ...more })
type Samples = ReturnType<typeof samplePath>

function expectSound(samples: Samples) {
  expect(samples.length).toBeGreaterThan(1)
  samples.forEach((p, i) => {
    for (const k of ['x', 'y', 'nx', 'ny', 's', 'w', 'tone'] as const) expect(Number.isFinite(p[k]), `${k} of sample ${i}`).toBe(true)
    if (i) expect(p.s).toBeGreaterThanOrEqual(samples[p.from]!.s)
  })
}
const nearest = (samples: Samples, p: Pt) => Math.min(...samples.map(s => Math.hypot(s.x - p.x, s.y - p.y)))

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
    expect(host.querySelector('.way-line')!.getAttribute('aria-hidden')).toBe('true')
    expect(() => line.frame(0, 800, 16)).not.toThrow()
    line.destroy()
    // full motion; a frame may carry a time a little in the past
    const moving = createLine(host, () => false)
    for (const dt of [16, -5, -5, 0, 64, 16]) expect(() => moving.frame(300, 800, dt)).not.toThrow()
    moving.destroy()
    expect(host.querySelector('.way-line')).toBeNull()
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
