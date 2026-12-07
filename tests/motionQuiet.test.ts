import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

/** A stand-in for requestIdleCallback that the test runs by hand, with the idle time it says. */
function manualIdle() {
  const pending: ((deadline: { timeRemaining: () => number }) => void)[] = []
  vi.stubGlobal('requestIdleCallback', (cb: (deadline: { timeRemaining: () => number }) => void) => pending.push(cb))
  vi.stubGlobal('cancelIdleCallback', vi.fn())
  return {
    run: (timeRemaining = 40) => pending.shift()?.({ timeRemaining: () => timeRemaining }),
    get waiting() { return pending.length },
  }
}

beforeEach(() => { vi.useFakeTimers() })
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.resetModules()
})

describe('whenQuiet (idle AND not scrolling)', () => {
  it('runs once, in an idle period', async () => {
    const idle = manualIdle()
    const { whenQuiet, QUIET_RETRY } = await import('@/motion/quiet')
    const { SCROLL_QUIET } = await import('@/motion/install')
    const fn = vi.fn()
    whenQuiet(fn)
    expect(fn).not.toHaveBeenCalled()
    // the chunk may have been evaluated in mid-scroll: it assumes scrolling until SCROLL_QUIET has passed
    idle.run()
    expect(fn).not.toHaveBeenCalled()
    vi.advanceTimersByTime(Math.max(SCROLL_QUIET, QUIET_RETRY))
    idle.run()
    expect(fn).toHaveBeenCalledTimes(1)
    expect(idle.waiting).toBe(0)
  })

  it('waits while the reader is scrolling, however idle the browser says it is', async () => {
    const idle = manualIdle()
    const { whenQuiet, QUIET_RETRY } = await import('@/motion/quiet')
    const { SCROLL_QUIET } = await import('@/motion/install')
    const fn = vi.fn()
    whenQuiet(fn)
    for (let frame = 0; frame < 5; frame++) {
      window.dispatchEvent(new Event('scroll'))
      idle.run()
      expect(fn).not.toHaveBeenCalled()
      vi.advanceTimersByTime(QUIET_RETRY) // looks again a little later
      expect(idle.waiting).toBe(1)
    }
    vi.advanceTimersByTime(SCROLL_QUIET) // the scrolling has stopped
    idle.run()
    expect(fn).toHaveBeenCalledTimes(1)
  })

  it('waits when the frame has too little idle time left, and while its owner is busy', async () => {
    const idle = manualIdle()
    const { whenQuiet, QUIET_RETRY, IDLE_BUDGET } = await import('@/motion/quiet')
    const fn = vi.fn()
    let busy = true
    vi.advanceTimersByTime(1000)
    whenQuiet(fn, () => busy)
    idle.run(IDLE_BUDGET - 1)
    vi.advanceTimersByTime(QUIET_RETRY)
    idle.run() // plenty of time, but an animation is playing
    expect(fn).not.toHaveBeenCalled()
    busy = false
    vi.advanceTimersByTime(QUIET_RETRY)
    idle.run()
    expect(fn).toHaveBeenCalledTimes(1)
  })

  it('remembers how far down the page the reader has been', async () => {
    manualIdle()
    const { depthSeen, resetDepth } = await import('@/motion/quiet')
    const at = (y: number) => {
      Object.defineProperty(window, 'scrollY', { value: y, configurable: true })
      window.dispatchEvent(new Event('scroll'))
    }
    Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true })
    at(0)
    resetDepth()
    expect(depthSeen()).toBe(800)
    at(1200)
    at(0) // back at the top
    expect(depthSeen()).toBe(2000)
    resetDepth() // a new page
    expect(depthSeen()).toBe(800)
  })

  it('can be cancelled', async () => {
    const idle = manualIdle()
    const { whenQuiet } = await import('@/motion/quiet')
    const fn = vi.fn()
    whenQuiet(fn)()
    idle.run()
    vi.advanceTimersByTime(1000)
    expect(fn).not.toHaveBeenCalled()
  })

  it('works without requestIdleCallback (Safari)', async () => {
    vi.stubGlobal('requestIdleCallback', undefined)
    const { whenQuiet, IDLE_FALLBACK } = await import('@/motion/quiet')
    const fn = vi.fn()
    vi.advanceTimersByTime(1000)
    whenQuiet(fn)
    vi.advanceTimersByTime(IDLE_FALLBACK)
    expect(fn).toHaveBeenCalledTimes(1)
  })
})
