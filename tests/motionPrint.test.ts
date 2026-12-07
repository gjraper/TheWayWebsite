import { afterEach, describe, expect, it, vi } from 'vitest'

// anime.js is not under test: inert stand-ins for everything the motion layer imports.
const inert = () => ({ play: vi.fn(), cancel: vi.fn(), then: vi.fn(), add() { return this } })
vi.mock('animejs/animation', () => ({ animate: inert }))
vi.mock('animejs/timeline', () => ({ createTimeline: inert }))
vi.mock('animejs/utils', () => ({ stagger: () => () => 0 }))
vi.mock('animejs/easings/spring', () => ({ spring: () => ({}) }))
vi.mock('animejs/events', () => ({ onScroll: () => ({ revert: vi.fn(), container: { refresh: vi.fn() } }) }))
// Quiet moments are handed out by the test (see tests/motionQuiet.test.ts for the real thing).
const waiting: (() => void)[] = []
vi.mock('@/motion/quiet', () => ({ resetDepth: () => {}, depthSeen: () => 0, whenQuiet: (fn: () => void) => { waiting.push(fn); return () => {} } }))
const quiet = () => { for (let i = 0; i < 50 && waiting.length; i++) waiting.shift()!() }
vi.mock('animejs/text', () => ({ splitText: () => ({ words: [], revert: vi.fn(), resizeObserver: { disconnect: vi.fn() } }) }))

/** A page whose order of service and a fleuron sit below an 800 px screen. */
function page() {
  document.body.innerHTML = `
    <div class="sheet">
      <h1 id="page-title">Plan Your Visit</h1>
      <ol data-motion="timeline">
        <li data-motion-part="step">
          <span data-motion-part="time">9am</span>
          <div data-motion-part="body"><h3 data-motion-part="title">Worship</h3><p data-motion-part="text">We sing.</p></div>
        </li>
      </ol>
      <span class="fleuron">❦</span>
    </div>`
  const below = (el: Element) => {
    el.getBoundingClientRect = () => ({ top: 1500, bottom: 1540, left: 0, right: 100, width: 100, height: 40, x: 0, y: 1500, toJSON: () => ({}) })
  }
  document.querySelectorAll('[data-motion-part="step"], .fleuron').forEach(below)
  const hidden = () => [...document.querySelectorAll<HTMLElement>('.sheet [style]')]
  return { hidden }
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetModules()
  document.body.innerHTML = ''
})

describe('printing', () => {
  async function start(media?: { matches?: boolean; addEventListener: (type: string, cb: (e: { matches: boolean }) => void) => void }) {
    Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true })
    vi.stubGlobal('matchMedia', (query: string) => (query === 'print' && media ? media : { matches: false, addEventListener: () => {} }))
    waiting.length = 0
    const { startMotion } = await import('@/motion/index')
    startMotion()
    quiet() // the scan, the warm-ups, then the elements are armed, one small step per quiet moment
  }

  it('arms nothing when the page is already being printed (print preview open at load)', async () => {
    const { hidden } = page()
    await start({ matches: true, addEventListener: () => {} })
    expect(hidden()).toEqual([])
  })

  it('beforeprint puts everything that was armed back, so nothing prints blank', async () => {
    const { hidden } = page()
    await start()
    // armed: the parts of the step and the fleuron are hidden while they wait below the screen
    expect(hidden().length).toBeGreaterThanOrEqual(4)
    expect(document.querySelector<HTMLElement>('[data-motion-part="title"]')!.style.opacity).toBe('0')

    window.dispatchEvent(new Event('beforeprint'))
    expect(hidden()).toEqual([])
    expect(document.querySelector('.sheet')!.innerHTML).not.toContain('style=')
  })

  it("Safari: the 'print' media query does the same", async () => {
    const { hidden } = page()
    let onChange: (e: { matches: boolean }) => void = () => {}
    await start({ addEventListener: (_type, cb) => { onChange = cb } })
    expect(hidden().length).toBeGreaterThan(0)

    onChange({ matches: false }) // leaving print preview: nothing to do
    expect(hidden().length).toBeGreaterThan(0)
    onChange({ matches: true })
    expect(hidden()).toEqual([])
  })

  it('nothing is touched in the task that starts the motion layer', async () => {
    const { hidden } = page()
    Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true })
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => {} }))
    waiting.length = 0
    const { startMotion } = await import('@/motion/index')
    startMotion()
    expect(hidden()).toEqual([]) // the scan waits for a quiet moment
    quiet()
    expect(hidden().length).toBeGreaterThan(0)
  })

  it('the page title on screen was never touched', async () => {
    page()
    await start()
    expect(document.getElementById('page-title')!.hasAttribute('style')).toBe(false)
  })
})
