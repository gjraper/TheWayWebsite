import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { start } from '@/light'

vi.mock('@/light/wipe', () => ({ createWipe: () => ({ cancel() {}, prepare() {} }) })) // (the brush of the page turn: pageTurn.test.ts)

/** The one loop that everything moves by (src/light/index.ts): a page with a sky and a line, canvases that take whatever they are given, and a clock in the test’s hand. */
describe('the loop', () => {
  let clock = 0, id = 0, linked = true
  const asked = new Map<number, FrameRequestCallback>()
  const heard: (() => void)[] = []
  /** The next frame. How many times did the loop run in it? */
  function tick() {
    const due = Array.from(asked.values())
    asked.clear()
    clock += 16
    due.forEach(run => run(clock))
    return due.length
  }
  const ticks = (n: number) => Array.from({ length: n }, tick)
  const sheets = () => Array.from(document.querySelectorAll<HTMLCanvasElement>('.way-line canvas'))
  const sky = () => document.querySelector<HTMLCanvasElement>('.sky')!

  beforeEach(() => {
    linked = true
    asked.clear()
    vi.stubGlobal('requestAnimationFrame', (run: FrameRequestCallback) => { asked.set(++id, run); return id })
    vi.stubGlobal('cancelAnimationFrame', (which: number) => { asked.delete(which) })
    vi.spyOn(performance, 'now').mockImplementation(() => clock)
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => new Proxy({}, {
      get: (_, key) => ({ getProgramParameter: () => linked, getExtension: () => null, getAttachedShaders: () => [] } as Record<PropertyKey, unknown>)[key] ?? (() => ({})),
      set: () => true,
    }) as never)
    // Whatever the loop listens to, it stops listening after the test.
    for (const target of [window, document]) {
      const listen = target.addEventListener.bind(target) as (...given: unknown[]) => void
      vi.spyOn(target, 'addEventListener').mockImplementation((...given: unknown[]) => { listen(...given); heard.push(() => (target.removeEventListener as (...given: unknown[]) => void).apply(target, given)) })
    }
    document.documentElement.dataset.motion = 'full'
    document.body.innerHTML = '<canvas class="sky"></canvas><canvas class="land"></canvas><div id="way"><main id="main"><section data-sky="0.1,0.6"></section></main><i data-way="90"></i><i data-way="80"></i><i data-way="90"></i></div><canvas class="wipe"></canvas>'
    const put = (el: Element, y: number, height: number) => { el.getBoundingClientRect = () => new DOMRect(0, y, 1000, height) }
    put(document.getElementById('way')!, 0, 4000)
    put(document.querySelector('section')!, 0, 4000)
    document.querySelectorAll('i').forEach((el, i) => put(el, i * 1900, 1))
  })
  afterEach(() => {
    heard.splice(0).forEach(stop => stop())
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    delete document.documentElement.dataset.motion
    document.documentElement.classList.remove('has-land')
    document.body.innerHTML = ''
  })

  it('runs once a frame: twice would move everything twice as fast', () => {
    start()
    expect(ticks(30)).toEqual(Array(30).fill(1))
    window.dispatchEvent(new Event('scroll'))
    window.dispatchEvent(new Event('scroll'))
    expect(ticks(9)).toEqual(Array(9).fill(1))
    sky().dispatchEvent(new Event('webglcontextlost', { cancelable: true }))
    ticks(3)
    sky().dispatchEvent(new Event('webglcontextrestored'))
    expect(ticks(9)).toEqual(Array(9).fill(1))
  })

  it('… also when the land has come, which it says in the middle of a frame', async () => {
    start()
    await vi.waitFor(() => { tick(); expect(document.documentElement.classList.contains('has-land')).toBe(true) })
    expect(ticks(30)).toEqual(Array(30).fill(1))
  })

  it('… also where the sky turns out not to work, in the middle of a frame', () => {
    linked = false
    vi.spyOn(console, 'error').mockImplementation(() => {}) // (in development it says why)
    start()
    expect(Math.max(...ticks(30))).toBe(1)
    expect(document.documentElement.classList.contains('has-sky')).toBe(false)
  })

  it('takes no harm when a frame carries an earlier time than the measuring before it', () => {
    document.querySelector<HTMLElement>('section')!.dataset.sky = '0.01,1'
    start()
    ticks(3)
    vi.stubGlobal('scrollY', 3000) // the sky has a long way to go: backwards in time it would leave the day
    const due = Array.from(asked.values())
    asked.clear()
    expect(() => due.forEach(run => run(clock - 60))).not.toThrow()
    expect(ticks(9)).toEqual(Array(9).fill(1))
  })

  it('goes on without the land if its file cannot be fetched', async () => {
    vi.resetModules()
    vi.doMock('@/light/land', () => { throw new Error('offline') })
    ;(await import('@/light')).start()
    await expect(import('@/light/land')).rejects.toThrow()
    expect(ticks(30)).toEqual(Array(30).fill(1))
    expect(sky().hasAttribute('data-up')).toBe(true)
    expect(document.documentElement.classList.contains('has-land')).toBe(false)
    vi.doUnmock('@/light/land')
  })

  it.each([
    ['contextrestored', 'full', () => sheets()[1]!],
    ['webglcontextrestored', 'full', sky],
    ['contextrestored', 'calm', () => sheets()[1]!],
    ['webglcontextrestored', 'calm', sky],
  ])('writes the line again when a graphics reset has wiped it (%s, %s motion)', (reset, motion, where) => {
    document.documentElement.dataset.motion = motion
    start()
    ticks(400)
    // In calm motion nothing goes on by itself: the loop sleeps, and has to be woken.
    expect(tick()).toBe(motion === 'calm' ? 0 : 1)
    const before = sheets()
    expect(before.length).toBeGreaterThan(1)
    ticks(5)
    expect(sheets()).toEqual(before)
    where().dispatchEvent(new Event(reset))
    tick() // what is on the screen at once, the rest one sheet a frame
    expect(sheets().length).toBeGreaterThan(1)
    ticks(before.length)
    expect(sheets().length).toBe(before.length)
    expect(sheets().filter(sheet => before.includes(sheet))).toEqual([])
  })

  /** On a phone the line needs to know how far the words reach (src/light/room.ts, a file that only narrow screens load). */
  describe('and the file for narrow screens', () => {
    const line = () => document.querySelector('.way-line')
    let wide = false
    const turned: (() => void)[] = []
    const turn = (to: boolean) => { wide = to; turned.forEach(tell => tell()) }
    beforeEach(() => {
      wide = false
      turned.length = 0
      vi.stubGlobal('matchMedia', () => ({ get matches() { return wide }, addEventListener: (_: string, tell: () => void) => { turned.push(tell) } }))
    })
    afterEach(() => { vi.doUnmock('@/light/room'); vi.resetModules() })
    /** The light, and what it hears from the file. */
    const light = async (file: () => object) => {
      const fetched = vi.fn(file)
      vi.resetModules()
      vi.doMock('@/light/room', fetched)
      return { fetched, ...(await import('@/light')) }
    }
    const lean = vi.fn(), words = { key: 1 }
    const roomBeside = vi.fn((..._: unknown[]) => ({ ...words, lean })), watch = vi.fn((_host: Element, _changed: () => void) => {})

    it('the first line waits for it, everything else does not', async () => {
      const { start } = await light(() => ({ roomBeside, watch }))
      start()
      expect(line()).toBe(null)
      expect(document.documentElement.classList.contains('has-sky')).toBe(true)
      await vi.waitFor(() => expect(line()).not.toBe(null))
      expect(roomBeside).toHaveBeenCalled()
      expect(document.querySelectorAll('.way-line').length).toBe(1)
    })

    it('the line leans on it, and again once the words stand elsewhere, but not in a wide window', async () => {
      const { start } = await light(() => ({ roomBeside, watch }))
      lean.mockClear()
      start()
      await vi.waitFor(() => expect(lean).toHaveBeenCalled())
      expect(roomBeside.mock.lastCall!.slice(1, 3)).toEqual([1000, 4000]) // the size of the page
      expect(roomBeside.mock.lastCall![3]).toBeGreaterThan(12) // half the brush, and air
      const settle = async () => { lean.mockClear(); window.dispatchEvent(new Event('resize')); await new Promise(done => setTimeout(done, 150)) }
      await settle()
      expect(lean).not.toHaveBeenCalled() // nothing has moved
      words.key = 2
      await settle()
      expect(lean).toHaveBeenCalled()
      words.key = 3
      wide = true
      await settle()
      expect(lean).not.toHaveBeenCalled()
    })

    it('the line looks again when words change by themselves, though the page keeps its size', async () => {
      const { start } = await light(() => ({ roomBeside, watch }))
      watch.mockClear()
      start()
      await vi.waitFor(() => expect(watch).toHaveBeenCalled())
      const [host, changed] = watch.mock.lastCall!
      expect(host).toBe(document.getElementById('way'))
      await vi.waitFor(() => expect(line()).not.toBe(null))
      lean.mockClear()
      words.key = 4
      changed()
      await vi.waitFor(() => expect(lean).toHaveBeenCalled())
    })

    it('if it never comes the line is there all the same', async () => {
      const { start } = await light(() => { throw new Error('offline') })
      start()
      await vi.waitFor(() => expect(line()).not.toBe(null))
    })

    it('… also if it only takes too long: the line begins without it, and leans once it is there', async () => {
      let arrive = () => {}
      const { start } = await light(() => new Promise<object>((done) => { arrive = () => done({ roomBeside, watch }) }))
      const later = vi.spyOn(window, 'setTimeout')
      roomBeside.mockClear()
      start()
      expect(line()).toBe(null)
      const [begin] = later.mock.calls.find(([, ms]) => ms === 2000)! as unknown as [() => void]
      begin()
      const first = line()
      expect(first).not.toBe(null)
      expect(roomBeside).not.toHaveBeenCalled()
      await vi.waitFor(() => { arrive(); expect(roomBeside).toHaveBeenCalled() })
      expect(line()).toBe(first)
    })

    it('a wide window does without it until it becomes a narrow one', async () => {
      wide = true
      roomBeside.mockClear()
      const { start, fetched } = await light(() => ({ roomBeside, watch }))
      start()
      const first = line()
      expect(first).not.toBe(null)
      ticks(20)
      expect(fetched).not.toHaveBeenCalled()
      turn(false)
      await vi.waitFor(() => expect(roomBeside).toHaveBeenCalled())
      expect(line()).toBe(first) // the same line, laid out anew: it does not begin again at the top
    })
  })
})
