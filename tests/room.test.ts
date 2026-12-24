import { afterEach, describe, expect, it, vi } from 'vitest'
import { samplePath, type Pt } from '@/light/line'
import { lean, roomBeside, roomFor, watch, wordsOf, type Box } from '@/light/room'

const at = (x: number, y: number, more: Partial<Pt> = {}): Pt => ({ x, y, tone: 0, ...more })
const W = 390, H = 3000, CLEAR = 17, MOST = W * 0.56
const line = (right: number, top: number, height = 30): Box => ({ right, top, bottom: top + height })
/** How far to the right the line has to stay at a height, as `lean` reads it. */
const edgeAt = (edge: Float64Array, y: number) => { const r = Math.floor(y / 8), f = y / 8 - r; return edge[r]! + (edge[r + 1]! - edge[r]!) * f }

describe('roomFor (how far the words reach, on a phone)', () => {
  it('is never closer to any words than the room they need, whatever is around them', () => {
    // lines of words of every length, one after the other and with gaps
    const boxes = Array.from({ length: 60 }, (_, i) => line(120 + ((i * 97) % 240), 40 + i * 47, 22 + (i % 3) * 9))
    const edge = roomFor(boxes, MOST, H, CLEAR)
    for (const { right, top, bottom } of boxes) {
      for (let y = top; y <= bottom; y++) expect(edgeAt(edge, y), `beside the words at ${top}`).toBeGreaterThanOrEqual(right + CLEAR - 0.001)
    }
  })

  it('goes no further into the page than it may, also where there are no words at all', () => {
    expect([...roomFor([], MOST, H, CLEAR)].every(x => Math.abs(x - MOST) < 1e-6)).toBe(true)
    expect(Math.min(...roomFor([line(30, 900)], MOST, H, CLEAR))).toBeCloseTo(MOST, 6)
  })

  it('has no corners: a long line of words is seen from afar', () => {
    const edge = roomFor([line(360, 1400)], MOST, H, CLEAR)
    const slope = Array.from(edge, (x, i) => (i ? x - edge[i - 1]! : 0)), bend = slope.map((v, i) => (i ? v - slope[i - 1]! : 0))
    expect(Math.max(...slope.map(Math.abs))).toBeLessThan(16) // px to a row of 8
    expect(Math.max(...bend.map(Math.abs))).toBeLessThan(4)
  })
})

describe('lean (into the room beside the words)', () => {
  const words = Array.from({ length: 10 }, (_, i) => line(i % 4 ? 250 : 330, 500 + i * 60))
  const edge = roomFor(words, MOST, H, CLEAR)
  const room = { key: 1, lean: (...[path, pts, spots]: Parameters<ReturnType<typeof roomBeside>['lean']>) => lean(path, pts, spots, edge, W) }
  const drawn = (pts: Pt[], beside?: typeof room) => { const { x, y, s, length } = samplePath(pts, W * 0.09, W, true, beside); return Array.from({ length }, (_, i) => ({ x: x[i]!, y: y[i]!, s: s[i]! })) }
  const right = [at(W * 0.97, 100), at(W * 0.97, 1500), at(W * 0.97, 2800)]

  it('takes the line from the edge into the room, and never nearer to the words than they need', () => {
    const plain = drawn(right), leaning = drawn(right, room)
    expect(Math.min(...plain.map(p => p.x))).toBeGreaterThan(W * 0.9)
    expect(Math.min(...leaning.map(p => p.x))).toBeLessThan(W * 0.75)
    for (const { right: end, top, bottom } of words) for (const p of leaning) if (p.y > top && p.y < bottom) expect(p.x).toBeGreaterThan(end + CLEAR - 1)
  })

  it('… but starts and ends where it is told to', () => {
    const leaning = drawn(right, room)
    expect(leaning[0]!.x).toBeCloseTo(W * 0.97, 0)
    expect(leaning.at(-1)!.x).toBeCloseTo(W * 0.97, 0)
  })

  it('leaves alone what is not on its way down the right edge: a crossing, the left edge, a shape', () => {
    const course = (way: Pt[], beside?: typeof room) => drawn(way, beside).map(p => [p.x, p.y].map(v => +v.toFixed(6)))
    for (const way of [
      [at(W * 0.97, 100), at(W * 0.024, 900), at(W * 0.97, 1700)],
      [at(W * 0.024, 100), at(W * 0.024, 1500), at(W * 0.024, 2800)],
      [at(W * 0.97, 100), at(W * 0.68, 700, { shape: 'cross', size: 120 }), at(W * 0.97, 1500)],
      [at(W * 1.05, 100), at(W * 1.05, 1500)],
    ]) expect(course(way, room)).toEqual(course(way))
  })

  it('has no corner where the room begins, not even right below a full line of words on a small phone', () => {
    const small = 320, beside = roomFor([line(small * 0.93, 700), line(small * 0.93, 1500)], small * 0.56, H, CLEAR)
    const { x, y, length } = samplePath([100, 1500, 2800].map(down => at(small * 0.97, down)), small * 0.09, small, true, { key: 1, lean: (path, pts, spots) => lean(path, pts, spots, beside, small) })
    const course = Array.from({ length: length - 1 }, (_, i) => Math.atan2(y[i + 1]! - y[i]!, x[i + 1]! - x[i]!))
    expect(Math.max(...course.slice(1).map((c, i) => Math.abs(c - course[i]!)))).toBeLessThan(0.15) // radians, from one sample to the next
  })

  it('keeps the length of the line right: everything that follows is timed by it', () => {
    const s = drawn(right, room)
    s.forEach((p, i) => { if (i) expect(p.s - s[i - 1]!.s).toBeCloseTo(Math.hypot(p.x - s[i - 1]!.x, p.y - s[i - 1]!.y), 0) })
    expect(s.at(-1)!.s).toBeGreaterThan(2700)
  })
})

/** A page in the test’s hand: every element has the box it is given, and its words fill it. */
describe('wordsOf (what is on the page)', () => {
  const box = new Map<Element, DOMRect>()
  const page = (html: string, boxes: Record<string, [x: number, y: number, w: number, h: number]>, scrolled = 0) => {
    document.body.innerHTML = `<div id="way">${html}</div>`
    const host = document.getElementById('way')!
    box.set(host, new DOMRect(0, -scrolled, W, H))
    for (const [selector, [x, y, w, h]] of Object.entries(boxes)) box.set(host.querySelector(selector)!, new DOMRect(x, y - scrolled, w, h))
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) { return box.get(this) ?? new DOMRect() })
    vi.spyOn(Range.prototype, 'getClientRects').mockImplementation(function (this: Range) { return [box.get((this.startContainer as Node).parentElement!) ?? new DOMRect()] as never })
    return host
  }
  afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); box.clear(); document.body.innerHTML = '' })

  it('finds words, buttons, icons and photographs, wherever the reader has scrolled to', () => {
    const parts = '<p>Come as you are.</p><button></button><svg></svg><figure data-reveal="sweep"></figure><span data-keep></span>'
    const boxes = { p: [20, 100, 300, 30], button: [20, 200, 250, 44], svg: [350, 300, 20, 20], figure: [20, 400, 350, 180], span: [0, 700, 335, 900] } as const
    const all = [[320, 100, 130], [270, 200, 244], [370, 300, 320], [370, 400, 580], [335, 700, 1600]]
    for (const scrolled of [0, 850]) expect(wordsOf(page(parts, boxes as never, scrolled), 180).map(b => [b.right, b.top, b.bottom])).toEqual(all)
  })

  it('has no eye for what is short, unseen, or travels with the screen', () => {
    const host = page('<p>Hi</p><p class="visually-hidden">(opens in a new tab)</p><div data-keep="off"><b>9:00</b></div><i></i>', { 'p': [20, 100, 60, 30], '.visually-hidden': [20, 200, 300, 20], 'b': [100, 900, 280, 90], 'i': [0, 0, 380, 0] })
    expect(wordsOf(host, 180)).toEqual([])
  })

  it('keeps clear of a link with all of its underline, also where its last line of words is short', () => {
    const host = page('<a class="link"><b>Add Sunday worship to</b><i>your calendar</i></a>', { a: [20, 100, 300, 58], b: [20, 100, 300, 24], i: [20, 126, 120, 24] })
    expect(wordsOf(host, 180)).toContainEqual({ right: 320, top: 100, bottom: 158 })
  })

  it.each(['class="is-armed" data-reveal="rise"', 'class="is-ahead"', 'class="enter-soft"'])('counts what has yet to rise into view where it will stand, its icons too (%s)', (waiting) => {
    const host = page(`<p ${waiting}>Come as you are. <svg></svg></p>`, { p: [20, 142, 300, 30], svg: [330, 146, 20, 20] }) // 42 px too low
    vi.stubGlobal('getComputedStyle', (e: Element) => ({ transform: e.matches('p') ? 'matrix(1, 0, 0, 1, 0, 42)' : 'none' }))
    expect(wordsOf(host, 180)).toEqual([{ right: 320, top: 100, bottom: 130 }, { right: 350, top: 104, bottom: 124 }])
  })

  it('takes a word that rises and turns by the frame it does so in, which stands still: the line is where it is before and after', () => {
    const word = (turned: boolean) => wordsOf(page(`<h2 data-reveal="words"${turned ? ' class="is-armed"' : ''}><span class="w"><span>Community</span></span></h2>`, { '.w': [20, 100, 300, 40], '.w > span': turned ? [22, 139, 306, 61] : [20, 104, 300, 32] }), 180)
    expect(word(true)).toEqual([{ right: 320, top: 100, bottom: 140 }])
    expect(word(false)).toEqual(word(true))
  })

  it('has another key when there is more room or less', () => {
    const key = (w: number) => roomBeside(page('<p>Next service</p>', { p: [20, 1000, w, 30] }), W, H, CLEAR).key
    expect(key(300)).toBe(key(300))
    expect(key(300)).not.toBe(key(340))
  })

  it('hears of words that change by themselves, but not of the line, which lies among them', async () => {
    document.body.innerHTML = '<div id="way"><div class="way-line"></div><main><p>This morning at 9am</p></main><footer><p>Sundays at 9am</p></footer></div>'
    const changed = vi.fn(), told = async (change: () => void) => { changed.mockClear(); change(); await new Promise(done => setTimeout(done)); return changed.mock.calls.length > 0 }
    watch(document.getElementById('way')!, changed)
    expect(await told(() => { document.querySelector('main p')!.firstChild!.nodeValue = 'We are gathering right now. Come and join us.' })).toBe(true)
    expect(await told(() => { document.querySelector('footer p')!.textContent = 'We are gathering right now.' })).toBe(true)
    expect(await told(() => { document.querySelector('.way-line')!.append(document.createElement('canvas')) })).toBe(false)
  })
})
