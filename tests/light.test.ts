import { describe, expect, it, vi } from 'vitest'
import { headFor, samplePath, squeeze, type Pt } from '@/light/line'
import { createReveals, passage } from '@/light/reveal'

const at = (x: number, y: number, more: Partial<Pt> = {}): Pt => ({ x, y, tone: 0, ...more })
type Samples = ReturnType<typeof samplePath>

function expectSound(samples: Samples) {
  expect(samples.length).toBeGreaterThan(1)
  samples.forEach((p, i) => {
    for (const k of ['x', 'y', 'nx', 'ny', 's', 'w', 'tone'] as const) expect(Number.isFinite(p[k]), `${k} of sample ${i}`).toBe(true)
    if (i) expect(p.s).toBeGreaterThanOrEqual(samples[i - 1]!.s)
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
