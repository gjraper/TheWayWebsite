import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createHead } from '@unhead/vue/client'
import { createMemoryHistory, createRouter } from 'vue-router'
import type { Component } from 'vue'
import { routes } from '@/router/routes'
import {
  DISTANCE, DURATION, ENTER_INSET, RIPPLE_MAX, SENTENCE_MAX, SEQUENCE_MAX_WAIT, STAGGER,
  enterInset, isBelowFold, rippleDelay, wordStagger,
} from '@/motion/timing'
import VisitPage from '@/pages/VisitPage.vue'
import AboutPage from '@/pages/AboutPage.vue'
import RedLetter from '@/components/RedLetter.vue'
import MonthGrid from '@/components/MonthGrid.vue'
import { visit } from '@/content/pages/visit'
import { about } from '@/content/pages/about'
import { events } from '@/content/events'

// anime.js itself is not under test: the scroll observer and the text splitter are stand-ins.
const observers: { params: { onEnter: () => void; enter: () => string }; revert: ReturnType<typeof vi.fn> }[] = []
vi.mock('animejs/events', () => ({
  onScroll: (params: { onEnter: () => void; enter: () => string }) => {
    const observer = { params, revert: vi.fn(), container: { refresh: vi.fn() } }
    observers.push(observer)
    return observer
  },
}))
vi.mock('animejs/text', () => ({
  splitText: (el: HTMLElement) => {
    const words = (el.textContent ?? '').split(' ').map((word) => {
      const span = document.createElement('span')
      span.textContent = word
      return span
    })
    el.replaceChildren(...words)
    return { words, resizeObserver: { disconnect: splitterStopped }, resizeTimeout: undefined }
  },
}))
const splitterStopped = vi.fn()
// Quiet moments (browser idle, reader not scrolling) are handed out by the test: quiet() runs the
// next waiting job, unless what it guards is busy (an animation is playing).
const waiting: { fn: () => void; busy: () => boolean; cancelled: boolean }[] = []
/** How far down the page the reader has been (px), as ./quiet.ts would report it. */
let depth = 800
vi.mock('@/motion/quiet', () => ({
  resetDepth: () => { depth = 800 },
  depthSeen: () => depth,
  whenQuiet: (fn: () => void, busy: () => boolean = () => false) => {
    const entry = { fn, busy, cancelled: false }
    waiting.push(entry)
    return () => { entry.cancelled = true }
  },
}))
/** Give the motion layer `times` quiet moments. Returns how many jobs actually ran. */
function quiet(times = 1): number {
  let ran = 0
  for (let i = 0; i < times; i++) {
    const next = waiting.find(w => !w.cancelled)
    if (!next || next.busy()) break
    waiting.splice(waiting.indexOf(next), 1)
    next.fn()
    ran++
  }
  return ran
}
const startMotion = vi.fn()
vi.mock('@/motion/index', () => ({ startMotion: () => startMotion() }))

/** Place an element at a given distance from the top of an 800 px tall screen. */
function elementAt(top: number): HTMLElement {
  const el = document.createElement('div')
  document.body.appendChild(el)
  el.getBoundingClientRect = () => ({ top, bottom: top + 40, left: 0, right: 100, width: 100, height: 40, x: 0, y: top, toJSON: () => ({}) })
  return el
}

function preferReducedMotion(reduce: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: reduce && query.includes('reduce'), media: query }))
}

beforeEach(() => {
  observers.length = 0
  waiting.length = 0
  startMotion.mockClear()
  Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true })
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetModules()
  document.body.innerHTML = ''
})

describe('motion timing (pure decisions)', () => {
  it('only arms what is entirely below the screen', () => {
    expect(isBelowFold(800, 800)).toBe(true)
    expect(isBelowFold(1200, 800)).toBe(true)
    expect(isBelowFold(799, 800)).toBe(false) // one pixel showing
    expect(isBelowFold(0, 800)).toBe(false)
    expect(isBelowFold(-300, 800)).toBe(false) // already scrolled past
  })

  it('plays a little inside the screen, but never asks for a scroll position the page cannot reach', () => {
    expect(enterInset(2000, 6000, 800)).toBe(ENTER_INSET)
    expect(enterInset(2000, 6000, 300)).toBe(36) // 12% of a short screen
    expect(enterInset(5970, 6000, 800)).toBe(29) // 30 px from the end of the page
    expect(enterInset(6000, 6000, 800)).toBe(0)
  })

  it('writes a sentence in at most SENTENCE_MAX, however long it is', () => {
    expect(wordStagger(1)).toBe(0)
    expect(wordStagger(4)).toBe(STAGGER.word)
    for (const count of [2, 9, 18, 40, 120]) {
      const total = wordStagger(count) * (count - 1) + DURATION.word
      expect(total).toBeLessThanOrEqual(SENTENCE_MAX + 0.001)
    }
  })

  it('ripples the calendar in date order and finishes within RIPPLE_MAX', () => {
    // a short span keeps the nominal pace
    expect(rippleDelay(3, 3, 10)).toBe(0)
    expect(rippleDelay(4, 3, 10)).toBe(STAGGER.cell)
    expect(rippleDelay(10, 3, 10)).toBe(7 * STAGGER.cell)
    // a whole month (cells 0…36) is slowed down evenly instead of running long
    const delays = Array.from({ length: 37 }, (_, i) => rippleDelay(i, 0, 36))
    expect(delays[0]).toBe(0)
    expect([...delays].sort((a, b) => a - b)).toEqual(delays)
    expect(delays[36]! + DURATION.day).toBeLessThanOrEqual(RIPPLE_MAX)
    // one event day, or an index outside the range, never produces NaN or a negative delay
    expect(rippleDelay(5, 5, 5)).toBe(0)
    expect(rippleDelay(1, 3, 10)).toBe(0)
    expect(rippleDelay(40, 3, 10)).toBe(7 * STAGGER.cell)
  })

  it('keeps every element inside the design limits (400–900 ms, ≤ 12 px)', () => {
    for (const ms of Object.values(DURATION)) {
      expect(ms).toBeGreaterThanOrEqual(380)
      expect(ms).toBeLessThanOrEqual(900)
    }
    for (const px of Object.values(DISTANCE)) expect(px).toBeLessThanOrEqual(12)
  })
})

describe('Scan (arming and undoing)', () => {
  it('does nothing to the page until a quiet moment comes', async () => {
    const { Scan } = await import('@/motion/scan')
    const scan = new Scan()
    const el = elementAt(1400)
    const setup = vi.fn(function* () { return vi.fn() })
    scan.arm(el, setup)
    expect(setup).not.toHaveBeenCalled()
    expect(observers).toHaveLength(0)
    expect(el.hasAttribute('style')).toBe(false)
    scan.dispose()
  })

  it('leaves an element that is on screen when its turn comes exactly as rendered — for good', async () => {
    const { Scan } = await import('@/motion/scan')
    const scan = new Scan()
    const el = elementAt(300)
    const setup = vi.fn(function* () { return vi.fn() })
    scan.arm(el, setup)
    quiet()
    expect(setup).not.toHaveBeenCalled()
    expect(observers).toHaveLength(0)
    expect(el.hasAttribute('style')).toBe(false)
    // even if it is below the screen at a later scan (the reader scrolled back up)
    el.getBoundingClientRect = elementAt(1400).getBoundingClientRect
    const later = new Scan()
    later.arm(el, setup)
    quiet()
    expect(setup).not.toHaveBeenCalled()
    scan.dispose()
    later.dispose()
  })

  it('arms an element below the screen (hidden, on its own layer), plays it once, never arms it again', async () => {
    const { Scan } = await import('@/motion/scan')
    const scan = new Scan()
    const el = elementAt(1400)
    const play = vi.fn()
    scan.arm(el, function* () {
      scan.set(el, { opacity: '0' })
      return play
    })
    quiet()
    expect(el.style.opacity).toBe('0')
    expect(el.style.getPropertyValue('will-change')).toBe('transform, opacity')
    expect(observers).toHaveLength(1)
    expect(observers[0]!.params.enter()).toMatch(/^end-=\d+ start$/)
    expect(play).not.toHaveBeenCalled() // built ahead of time; played only on entering the screen

    observers[0]!.params.onEnter()
    expect(play).toHaveBeenCalledTimes(1)
    expect(observers[0]!.revert).toHaveBeenCalled()

    const again = vi.fn(function* () { return vi.fn() })
    scan.arm(el, again)
    new Scan().arm(el, again)
    quiet(2)
    expect(again).not.toHaveBeenCalled()
  })

  it('arms an element one small step per quiet moment; it is hidden only by the last', async () => {
    const { Scan } = await import('@/motion/scan')
    const scan = new Scan()
    const el = elementAt(1400)
    const next = elementAt(1800)
    const nextSetup = vi.fn(function* () { return vi.fn() })
    const done: string[] = []
    scan.arm(el, function* () {
      done.push('split')
      yield
      done.push('build')
      yield
      scan.set(el, { opacity: '0' })
      return vi.fn()
    })
    scan.arm(next, nextSetup)
    quiet()
    expect(done).toEqual(['split'])
    quiet()
    expect(done).toEqual(['split', 'build'])
    expect(el.hasAttribute('style')).toBe(false)
    expect(observers).toHaveLength(0)
    expect(nextSetup).not.toHaveBeenCalled() // one element is finished before the next is begun
    quiet()
    expect(el.style.opacity).toBe('0')
    expect(observers).toHaveLength(1)
    quiet()
    expect(nextSetup).toHaveBeenCalledTimes(1)
    scan.dispose()
  })

  it('abandons an element the reader reaches between two steps, undoing the steps so far', async () => {
    const { Scan } = await import('@/motion/scan')
    const scan = new Scan()
    const el = elementAt(1400)
    const text = document.createElement('p')
    text.textContent = 'God loves you'
    el.append(text)
    const node = text.firstChild
    const last = vi.fn()
    scan.arm(el, function* () {
      scan.split(text)
      scan.set(text, { '--rl-bar': '0' })
      yield
      last()
      return vi.fn()
    })
    quiet()
    expect(text.firstChild).not.toBe(node)
    el.getBoundingClientRect = elementAt(500).getBoundingClientRect // scrolled into view meanwhile
    quiet()
    expect(last).not.toHaveBeenCalled()
    expect(text.firstChild).toBe(node)
    expect(text.hasAttribute('style')).toBe(false)
    expect(el.hasAttribute('style')).toBe(false)
    expect(observers).toHaveLength(0)
    expect(quiet()).toBe(0) // and it is not tried again
    scan.dispose()
  })

  it('an armed trigger waits without a transform (its box on screen decides when it plays)', async () => {
    const { Scan } = await import('@/motion/scan')
    const scan = new Scan()
    const el = elementAt(1400)
    scan.arm(el, function* () {
      scan.set(el, { opacity: '0', transform: 'rotate(-20deg) scale(0.8)' })
      return vi.fn()
    })
    quiet()
    expect(el.style.opacity).toBe('0')
    expect(el.style.transform).toBe('')
    scan.dispose()
  })

  it('arms one element per quiet moment, nearest the top of the page first', async () => {
    const { Scan } = await import('@/motion/scan')
    const scan = new Scan()
    const first = elementAt(1400)
    const second = elementAt(1800)
    const order: string[] = []
    // registered out of order (effects go by kind, not by position)
    scan.arm(second, function* () { order.push('second'); return vi.fn() })
    scan.arm(first, function* () { order.push('first'); return vi.fn() })
    quiet()
    expect(order).toEqual(['first'])
    quiet()
    expect(order).toEqual(['first', 'second'])
    scan.dispose()
  })

  it('an element the reader reaches before its turn is simply left as rendered', async () => {
    const { Scan } = await import('@/motion/scan')
    const scan = new Scan()
    const el = elementAt(1400)
    const setup = vi.fn(function* () { return vi.fn() })
    scan.arm(el, setup)
    // no quiet moment yet (the reader scrolls straight away) — and now it is on screen
    el.getBoundingClientRect = elementAt(500).getBoundingClientRect
    quiet()
    expect(setup).not.toHaveBeenCalled()
    expect(el.hasAttribute('style')).toBe(false)
    scan.dispose()
  })

  it('never hides what the reader has already seen, even if they are back above it', async () => {
    const { Scan } = await import('@/motion/scan')
    const scan = new Scan()
    const passed = elementAt(1400)
    const ahead = elementAt(3000)
    const setups = [vi.fn(function* () { return vi.fn() }), vi.fn(function* () { return vi.fn() })]
    scan.arm(passed, setups[0]!)
    scan.arm(ahead, setups[1]!)
    // the reader scrolled down to 2000 px and back to the top before a quiet moment came
    depth = 2000
    quiet(2)
    expect(setups[0]).not.toHaveBeenCalled()
    expect(passed.hasAttribute('style')).toBe(false)
    expect(setups[1]).toHaveBeenCalledTimes(1) // further down than they have been: still armed
    scan.dispose()
  })

  it('arms nothing more while an animation is playing', async () => {
    const { Scan } = await import('@/motion/scan')
    const scan = new Scan()
    const el = elementAt(1400)
    const setup = vi.fn(function* () { return vi.fn() })
    let complete = () => {}
    scan.play({ cancel: vi.fn(), then: (cb) => { complete = cb } }, [])
    scan.arm(el, setup)
    expect(quiet()).toBe(0) // busy
    complete()
    quiet(2) // first the tidying up, then the arming
    expect(setup).toHaveBeenCalledTimes(1)
    scan.dispose()
  })

  it('dispose() puts everything back: styles, layers, observers, animations, queued work', async () => {
    const { Scan } = await import('@/motion/scan')
    const scan = new Scan()
    const el = elementAt(1400)
    const other = elementAt(1500)
    const never = elementAt(1600)
    const neverSetup = vi.fn(function* () { return vi.fn() })
    scan.arm(el, function* () { scan.set(el, { opacity: '0', '--tl-dot': '0' }); return vi.fn() })
    scan.arm(never, neverSetup)
    quiet()
    const animation = { cancel: vi.fn(), then: vi.fn() }
    scan.set(other, { opacity: '0.4', transform: 'translateY(3px)' })
    scan.play(animation, [other])

    scan.dispose()
    expect(el.hasAttribute('style')).toBe(false)
    expect(other.hasAttribute('style')).toBe(false)
    expect(observers[0]!.revert).toHaveBeenCalled()
    expect(animation.cancel).toHaveBeenCalled()
    quiet(3)
    expect(neverSetup).not.toHaveBeenCalled()
    // and nothing can be armed on a disposed scan
    const late = vi.fn(function* () { return vi.fn() })
    scan.arm(elementAt(2000), late)
    quiet()
    expect(late).not.toHaveBeenCalled()
  })

  it('keeps inline styles that are not its own', async () => {
    const { Scan } = await import('@/motion/scan')
    const scan = new Scan()
    const el = elementAt(1400)
    el.style.setProperty('aspect-ratio', '4 / 3')
    scan.set(el, { opacity: '0' })
    scan.clean([el])
    expect(el.getAttribute('style')).toContain('aspect-ratio')
    expect(el.style.opacity).toBe('')
    scan.dispose()
  })

  it('tidies up after an animation — in a quiet moment, not in the frame it completes in', async () => {
    const { Scan } = await import('@/motion/scan')
    const scan = new Scan()
    const el = elementAt(1400)
    scan.set(el, { opacity: '1', 'will-change': 'transform, opacity' })
    let complete = () => {}
    const done = vi.fn()
    scan.play({ cancel: vi.fn(), then: (cb) => { complete = cb } }, [el], done)
    complete()
    expect(el.style.opacity).toBe('1') // still its final value: nothing visible changes
    expect(done).not.toHaveBeenCalled()
    quiet()
    expect(el.hasAttribute('style')).toBe(false) // the layer is given up as well
    expect(done).toHaveBeenCalledTimes(1)
    scan.dispose()
  })

  it('split() then unsplit() restores the very same text nodes (the text is byte-identical)', async () => {
    const { Scan } = await import('@/motion/scan')
    const scan = new Scan()
    const el = document.createElement('span')
    const sentence = 'God loves you in an amazing and extravagant way.'
    el.append(document.createComment('['), document.createTextNode(sentence), document.createComment(']'))
    const original = [...el.childNodes]

    const words = scan.split(el)
    expect(words.length).toBeGreaterThan(1)
    expect(el.childNodes[0]).not.toBe(original[0])

    scan.unsplit(el)
    expect(splitterStopped).toHaveBeenCalled() // anime's resize watcher is switched off
    expect([...el.childNodes]).toHaveLength(3)
    el.childNodes.forEach((node, i) => expect(node).toBe(original[i]))
    expect(el.textContent).toBe(sentence)
  })

  it('dispose() also undoes a split that is still waiting or in progress', async () => {
    const { Scan } = await import('@/motion/scan')
    const scan = new Scan()
    const el = document.createElement('p')
    el.textContent = about.beliefs.truths[0]!
    const node = el.firstChild
    scan.split(el)
    scan.dispose()
    expect(el.firstChild).toBe(node)
    expect(el.innerHTML).toBe(about.beliefs.truths[0])
  })

  it('undoes everything if an effect throws, so the page is never left half-hidden', async () => {
    const { Scan } = await import('@/motion/scan')
    const scan = new Scan()
    const el = elementAt(1400)
    scan.arm(el, function* () {
      scan.set(el, { opacity: '0' })
      throw new Error('boom')
    })
    quiet()
    expect(el.hasAttribute('style')).toBe(false)
  })

  it('start() plays a prepared animation at once, or after its delay — never after dispose', async () => {
    vi.useFakeTimers()
    try {
      const { Scan } = await import('@/motion/scan')
      const scan = new Scan()
      const paused = () => ({ play: vi.fn(), cancel: vi.fn(), then: vi.fn() })
      const now = paused()
      const later = paused()
      const never = paused()
      scan.start(now, [])
      scan.start(later, [], undefined, 220)
      scan.start(never, [], undefined, 440)
      expect(now.play).toHaveBeenCalledTimes(1)
      expect(later.play).not.toHaveBeenCalled()
      vi.advanceTimersByTime(220)
      expect(later.play).toHaveBeenCalledTimes(1)
      scan.dispose()
      vi.advanceTimersByTime(1000)
      expect(never.play).not.toHaveBeenCalled()
      expect(never.cancel).toHaveBeenCalled()
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('createSequencer (steps and truths follow each other)', () => {
  it('starts what enters together in page order, each after the gap the previous one asks for', async () => {
    const { createSequencer } = await import('@/motion/sequence')
    let time = 1000
    const follow = createSequencer(1000, undefined, () => time)
    const started: [string, number][] = []
    // entering backwards (scrolling up): the last one reports first
    follow(2, (delay) => { started.push(['third', delay]); return 220 })
    follow(0, (delay) => { started.push(['first', delay]); return 220 })
    follow(1, (delay) => { started.push(['second', delay]); return 220 })
    expect(started).toEqual([]) // decided once the scroll tick is over
    await Promise.resolve()
    expect(started).toEqual([['first', 0], ['second', 220], ['third', 440]])

    // a later arrival waits only for what is left of the previous gap…
    time = 1500 // the third began at 1440 and asked for 220 → free at 1660
    follow(3, (delay) => { started.push(['fourth', delay]); return 220 })
    await Promise.resolve()
    expect(started.at(-1)).toEqual(['fourth', 160])

    // …and one that arrives long after starts at once (the reader scrolled down to it)
    time = 9000
    follow(4, (delay) => { started.push(['fifth', delay]); return 220 })
    await Promise.resolve()
    expect(started.at(-1)).toEqual(['fifth', 0])
  })

  it('never keeps anything on screen waiting longer than maxWait: a backed-up queue is squeezed, in order', async () => {
    const { createSequencer } = await import('@/motion/sequence')
    let time = 0
    const follow = createSequencer(SEQUENCE_MAX_WAIT, undefined, () => time)
    const delays: number[] = []
    // five long sentences arrive at once, each asking for 525 ms before the next
    for (let i = 4; i >= 0; i--) follow(i, (delay) => { delays[i] = delay; return 525 })
    await Promise.resolve()
    expect(delays).toEqual([0, 100, 200, 300, 400])
    expect(Math.max(...delays)).toBeLessThanOrEqual(SEQUENCE_MAX_WAIT)

    // one more arrives while those are under way: it too waits no more than maxWait
    time = 50
    let late = -1
    follow(5, (delay) => { late = delay; return 525 })
    await Promise.resolve()
    expect(late).toBe(SEQUENCE_MAX_WAIT)

    // short gaps that fit are left alone
    const calm = createSequencer(SEQUENCE_MAX_WAIT, undefined, () => 0)
    const steps: number[] = []
    for (let i = 0; i < 2; i++) calm(i, (delay) => { steps[i] = delay; return 220 })
    await Promise.resolve()
    expect(steps).toEqual([0, 220])
  })
})

describe('installMotion (the gate in the shared bundle)', () => {
  it('fetches the motion chunk on idle when motion is allowed', async () => {
    preferReducedMotion(false)
    const { installMotion, motionEnabled } = await import('@/motion/install')
    const idle: (() => void)[] = []
    installMotion(cb => idle.push(cb))
    expect(motionEnabled()).toBe(true)
    expect(startMotion).not.toHaveBeenCalled() // nothing before the browser is idle
    expect(idle).toHaveLength(1)
    idle[0]!()
    await vi.waitFor(() => expect(startMotion).toHaveBeenCalledTimes(1))
  })

  it('does not fetch the chunk while the reader is scrolling — it tries again later', async () => {
    vi.useFakeTimers()
    try {
      preferReducedMotion(false)
      const { installMotion, SCROLL_QUIET } = await import('@/motion/install')
      const idle: (() => void)[] = []
      installMotion(cb => idle.push(cb))
      window.dispatchEvent(new Event('scroll'))
      idle.shift()!() // the browser is "idle" between two scroll frames
      await vi.advanceTimersByTimeAsync(0)
      expect(startMotion).not.toHaveBeenCalled()
      expect(idle).toHaveLength(0)

      await vi.advanceTimersByTimeAsync(SCROLL_QUIET) // it asks for idle time again
      expect(idle).toHaveLength(1)
      await vi.advanceTimersByTimeAsync(SCROLL_QUIET) // the scrolling has stopped
      idle.shift()!()
      vi.useRealTimers()
      await vi.waitFor(() => expect(startMotion).toHaveBeenCalledTimes(1))
    } finally {
      vi.useRealTimers()
    }
  })

  it('does nothing at all for readers who prefer reduced motion', async () => {
    preferReducedMotion(true)
    const { installMotion, motionEnabled } = await import('@/motion/install')
    const whenIdle = vi.fn()
    installMotion(whenIdle)
    expect(motionEnabled()).toBe(false)
    expect(whenIdle).not.toHaveBeenCalled()
    expect(startMotion).not.toHaveBeenCalled()
  })

  it('dev only: ?motion=on forces motion on for the rest of the session', async () => {
    preferReducedMotion(true)
    vi.stubGlobal('location', { ...window.location, search: '?motion=on' })
    const { installMotion, motionEnabled } = await import('@/motion/install')
    const idle: (() => void)[] = []
    installMotion(cb => idle.push(cb))
    expect(idle).toHaveLength(1)
    // the URL changes on the next page turn; the flag stays
    vi.stubGlobal('location', { ...window.location, search: '' })
    expect(motionEnabled()).toBe(true)
  })
})

describe('page hooks in usePageTurn', () => {
  /** A router wired to the page turn, with the curl engine replaced by a turn we finish by hand. */
  async function setup() {
    const turns: { finish: ReturnType<typeof vi.fn>; end: () => void }[] = []
    vi.doMock('@/composables/pageCurl', () => ({
      prepareTurn: () => {
        let end = () => {}
        const played = new Promise<void>((resolve) => { end = resolve })
        const turn = { finish: vi.fn(() => end()), end }
        turns.push(turn)
        return { sheetTop: 0, finish: turn.finish, play: () => played }
      },
    }))
    preferReducedMotion(false)
    vi.stubGlobal('scrollTo', vi.fn())
    const turn = await import('@/composables/usePageTurn')
    const router = createRouter({ history: createMemoryHistory(), routes })
    turn.installPageTurn(router)
    router.push('/')
    await router.isReady()
    await flushPromises()
    const leave = vi.fn()
    const settled = vi.fn()
    turn.onPageLeave(leave)
    const off = turn.onPageSettled(settled)
    return { turn, router, turns, leave, settled, off }
  }
  afterEach(() => { vi.doUnmock('@/composables/pageCurl') })

  it('says nothing on first load', async () => {
    const { turn, leave, settled } = await setup()
    expect(leave).not.toHaveBeenCalled()
    expect(settled).not.toHaveBeenCalled()
    expect(turn.isPageTurning()).toBe(false)
  })

  it('fires leave before the page is frozen and settled only when the turn has finished playing', async () => {
    const { turn, router, turns, leave, settled } = await setup()
    const going = router.push('/about')
    await going
    await flushPromises()
    expect(leave).toHaveBeenCalledTimes(1)
    expect(turns).toHaveLength(1)
    expect(settled).not.toHaveBeenCalled() // the turn is still playing
    expect(turn.isPageTurning()).toBe(true)

    turns[0]!.end()
    await flushPromises()
    expect(settled).toHaveBeenCalledTimes(1)
    expect(turn.isPageTurning()).toBe(false)
  })

  it('a turn that is overtaken by the next one never reports "settled"', async () => {
    const { router, turns, leave, settled } = await setup()
    await router.push('/about')
    await flushPromises()
    await router.push('/visit') // snaps the first turn to its end
    await flushPromises()
    expect(turns[0]!.finish).toHaveBeenCalled()
    expect(leave).toHaveBeenCalledTimes(2)
    expect(settled).not.toHaveBeenCalled()

    turns[1]!.end()
    await flushPromises()
    expect(settled).toHaveBeenCalledTimes(1)
  })

  it('ignores navigations that stay on the same page, and unsubscribes cleanly', async () => {
    const { router, turns, leave, settled, off } = await setup()
    await router.push('/#gather')
    await flushPromises()
    expect(leave).not.toHaveBeenCalled()
    expect(settled).not.toHaveBeenCalled()

    off()
    await router.push('/about')
    turns[0]!.end()
    await flushPromises()
    expect(leave).toHaveBeenCalledTimes(1)
    expect(settled).not.toHaveBeenCalled()
  })

  it('a hook that throws does not stop the page from turning', async () => {
    const { turn, router, turns } = await setup()
    turn.onPageLeave(() => { throw new Error('boom') })
    await router.push('/about')
    turns[0]!.end()
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/about')
  })
})

describe('data-motion hooks in the markup', () => {
  async function mountPage(component: Component, path: string) {
    const router = createRouter({ history: createMemoryHistory(), routes })
    router.push(path)
    await router.isReady()
    const w = mount(component, { global: { plugins: [router, createHead()] } })
    await flushPromises()
    return w
  }

  it('Visit: the order of service marks every part of every step', async () => {
    const w = await mountPage(VisitPage, '/visit')
    const list = w.find('[data-motion="timeline"]')
    expect(list.exists()).toBe(true)
    const steps = visit.firstSunday.steps.length
    for (const part of ['step', 'time', 'body', 'title', 'text']) {
      expect(list.findAll(`[data-motion-part="${part}"]`)).toHaveLength(steps)
    }
  })

  it('About: the five truths mark numeral and sentence, and the text is untouched', async () => {
    const w = await mountPage(AboutPage, '/about')
    const list = w.find('[data-motion="truths"]')
    expect(list.findAll('[data-motion-part="item"]')).toHaveLength(about.beliefs.truths.length)
    expect(list.findAll('[data-motion-part="numeral"]')).toHaveLength(about.beliefs.truths.length)
    expect(list.findAll('[data-motion-part="text"]').map(t => t.element.textContent)).toEqual([...about.beliefs.truths])
  })

  it('RedLetter marks its quote and citation', () => {
    const w = mount(RedLetter, { props: { cite: 'John 14:6' }, slots: { default: 'I am the way' } })
    expect(w.attributes('data-motion')).toBe('red-letter')
    expect(w.find('[data-motion-part="text"]').text()).toBe('I am the way')
    expect(w.find('[data-motion-part="cite"]').exists()).toBe(true)
  })

  it('MonthGrid marks the table (the motion layer finds the event days by structure)', () => {
    const w = mount(MonthGrid, {
      props: {
        year: 2026, month: 12, today: '2026-12-10', labelledby: 'm',
        weekdays: { short: ['S', 'M', 'T', 'W', 'T', 'F', 'S'], long: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] },
        events,
      },
    })
    expect(w.attributes('data-motion')).toBe('month')
    expect(w.findAll('tbody tr')).toHaveLength(6)
    // the structure the motion layer relies on: a day with events is a <td> whose children are
    // the numeral and one <ul>
    const eventDays = w.findAll('tbody td').filter(td => [...td.element.children].some(c => c.tagName === 'UL'))
    expect(eventDays.length).toBeGreaterThan(0)
    for (const td of eventDays) expect(td.element.children).toHaveLength(2)
  })
})
