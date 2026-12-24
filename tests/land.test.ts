import { afterEach, describe, expect, it, vi } from 'vitest'
import { chance, createLand, landOf, outline } from '@/light/land'

/** The columns of the outline from one place to another, in each of its three rows of buildings: how high, how bright, floodlit? */
const COLS = 2048
const columns = (picture: Uint8Array, from = 0, to = 1) => [0, 1, 2].flatMap(row => Array.from({ length: COLS }, (_, i) => i)
  .filter(i => i >= Math.round(from * COLS) && i < Math.round(to * COLS))
  .map(i => { const at = (row * COLS + i) * 4; return { x: i / COLS, high: picture[at]! / 255 * 142, tone: picture[at + 1]! / 28, lit: picture[at + 3] === 128, there: picture[at + 3]! > 0 } }))

describe('outline (of the city, seen from North Austin)', () => {
  const SPAN = 941 / 1108 // how much of the width is downtown when the campus stands beside it

  it('has room for three rows of buildings, 4 bytes a column', () => {
    for (const campus of [false, true]) expect(outline(campus)).toHaveLength(COLS * 4 * 4)
  })
  it('is downtown alone without the campus: from edge to edge, and nothing in it is floodlit', () => {
    const all = columns(outline(false))
    expect(all.some(c => c.lit)).toBe(false)
    for (const edge of [0, 0.999]) expect(columns(outline(false), edge, edge + 0.001).some(c => c.there)).toBe(true)
    expect(Math.max(...all.map(c => c.high))).toBeCloseTo(142, 0)
  })
  it('shows the same downtown with the campus beside it, only narrower', () => {
    const alone = columns(outline(false)), beside = columns(outline(true), 0, SPAN)
    const roof = (list: typeof alone, x: number) => Math.max(...list.filter(c => Math.abs(c.x - x) < 0.0006).map(c => c.high))
    let same = 0
    for (let x = 0.005; x < 0.995; x += 0.01) if (Math.abs(roof(alone, x) - roof(beside, x * SPAN)) < 1) same++
    expect(same).toBeGreaterThan(95) // (of 99; the rest fall on the edge of a building)
  })
  it('keeps the campus lower than downtown: the tower about half as high, the houses lower still', () => {
    const campus = columns(outline(true), SPAN + 0.001), tower = campus.filter(c => c.lit), houses = campus.filter(c => c.there && !c.lit)
    expect(Math.max(...tower.map(c => c.high))).toBeCloseTo(67.5, 0)
    expect(Math.max(...houses.map(c => c.high))).toBeLessThan(55)
  })
  it('floodlights the tower and nothing else: narrow, and narrower towards its top', () => {
    const lit = columns(outline(true)).filter(c => c.lit), wide = (over: number) => lit.filter(c => c.high > over).length / COLS * 1108
    expect(Math.min(...lit.map(c => c.x))).toBeGreaterThan(SPAN)
    expect(wide(50)).toBeCloseTo(12.6, 0)
    expect(wide(57)).toBeLessThan(wide(50))
    expect(wide(62)).toBeLessThan(wide(57))
    expect(wide(67)).toBeGreaterThan(3)
  })
})

describe('chance (where the trees stand)', () => {
  it('is the same on every machine, and even', () => {
    const picture = chance()
    expect(picture).toHaveLength(256 * 256 * 4)
    expect([...picture.slice(0, 4)]).toEqual([...chance().slice(0, 4)])
    const share = (from: number) => picture.filter(v => v >= from && v < from + 64).length / picture.length
    for (const from of [0, 64, 128, 192]) expect(share(from)).toBeCloseTo(0.25, 2)
  })
})

describe('landOf (what the hour does to the land)', () => {
  const light = (c: number[]) => c.reduce((a, b) => a + b)

  it('gets lighter from hour to hour, and never jumps', () => {
    for (const name of ['dark', 'leaf', 'wall', 'far']) for (let d = 0; d < 0.99; d += 0.01) {
      const now = landOf(d)[name]!, then = landOf(d + 0.01)[name]!
      expect(light(then), `${name} at ${d}`).toBeGreaterThanOrEqual(light(now) - 0.02)
      now.forEach((v, i) => expect(Math.abs(v - then[i]!)).toBeLessThan(0.05))
    }
  })
  it('lights the tower at night and lets it be by day', () => {
    const { white, top } = landOf(0.1)
    expect(light(white!)).toBeGreaterThan(0.5)
    expect(top![0]).toBeGreaterThan(2 * top![1]!) // orange
    expect(top![1]).toBeGreaterThan(top![2]!)
    for (const d of [0.4, 0.7, 1]) for (const name of ['white', 'top']) expect(light(landOf(d)[name]!)).toBe(0)
    expect(light(landOf(0.3).top!)).toBeCloseTo(light(top!) / 2)
  })
  it('is a finite number at every hour', () => {
    for (let d = 0; d <= 1; d += 0.01) for (const v of Object.values(landOf(d)).flat()) expect(Number.isFinite(v)).toBe(true)
  })
})

describe('createLand (paints it, a row a frame)', () => {
  afterEach(() => { vi.restoreAllMocks() })

  /** A land of 800 × 300 on a chip that takes whatever it is given. `frame` says how often it was asked to paint in that frame. */
  function open() {
    let paints = 0, now = 0, asked = 0
    const does: Record<string, () => unknown> = { getProgramParameter: () => true, getExtension: () => null, drawArrays: () => { paints++ } }
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => new Proxy({}, { get: (_, key: string) => does[key] ?? (() => ({})) }) as never)
    const canvas = document.createElement('canvas'), live = vi.fn()
    Object.defineProperties(canvas, { clientWidth: { value: 800 }, clientHeight: { get: () => { asked++; return 300 } } })
    const land = createLand(canvas, () => { asked++; return 900 }, live)!
    const frame = (day: number, busy = false) => { const before = paints; const more = land.frame(now += 40, day, busy); return { paints: paints - before, more } }
    land.resize(1)
    return { land, live, frame, asked: () => asked }
  }

  it('is there when the last row is painted, not before, and then rests', () => {
    const { live, frame } = open()
    for (let i = 0; i < 10; i++) expect(frame(0.1)).toEqual({ paints: 2, more: true }) // the town and nine rows, each into both pictures
    expect(live).not.toHaveBeenCalled()
    expect(frame(0.1).paints).toBe(3) // the last row, and all of it in the colours of the hour
    expect(live).toHaveBeenCalledExactlyOnceWith(true)
    expect(frame(0.1)).toEqual({ paints: 0, more: false })
    expect(frame(0.2)).toEqual({ paints: 1, more: true })
    expect(frame(0.2)).toEqual({ paints: 0, more: false })
  })
  it('asks the page for its size only when the window may be another, never while one scrolls', () => {
    const { land, frame, asked } = open(), first = asked()
    for (let i = 0; i < 40; i++) frame(0.1 + i * 0.01)
    expect(asked()).toBe(first)
    land.resize(1)
    expect(asked()).toBeGreaterThan(first)
  })
  it('builds nothing while a page turns, not even for a window of another size: it only takes on the hour', () => {
    const { land, live, frame } = open()
    for (let i = 0; i < 11; i++) frame(0.1)
    land.resize(1.5)
    expect(frame(0.3, true)).toEqual({ paints: 1, more: true })
    for (let i = 0; i < 5; i++) expect(frame(0.3, true)).toEqual({ paints: 0, more: false })
    expect(frame(0.3)).toEqual({ paints: 2, more: true })
    land.resize(2) // (and what was begun waits as well)
    expect(frame(0.3).paints).toBe(3) // the first of the new rows, and the land that is there, in the size it has now
    expect(frame(0.3, true).paints).toBe(0)
    for (let i = 0; i < 12; i++) frame(0.3)
    expect(frame(0.3)).toEqual({ paints: 0, more: false })
    expect(live).toHaveBeenCalledTimes(1)
  })
})
