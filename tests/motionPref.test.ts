import { afterEach, describe, expect, it, vi } from 'vitest'
import { followSystem, isCalm, motion, onMotionChange, setMotion, syncMotion } from '@/composables/motionPref'

afterEach(() => { vi.restoreAllMocks(); localStorage.clear(); delete document.documentElement.dataset.motion })

describe('motion preference', () => {
  it('is calm unless the page has been told otherwise', () => {
    delete document.documentElement.dataset.motion
    expect(isCalm()).toBe(true)
    syncMotion()
    expect(motion.value).toBe('calm')
    document.documentElement.dataset.motion = 'full'
    expect(isCalm()).toBe(false)
  })

  it('setMotion updates the page, remembers the choice and tells listeners', () => {
    const heard: string[] = []
    const off = onMotionChange(m => heard.push(m))
    setMotion('calm')
    expect([isCalm(), motion.value, document.documentElement.dataset.motion, localStorage.getItem('tw-motion')]).toEqual([true, 'calm', 'calm', 'calm'])
    setMotion('full')
    expect(isCalm()).toBe(false)
    off()
    setMotion('calm')
    expect(heard).toEqual(['calm', 'full'])
  })

  it('follows the system while the page is open, stores nothing for it, and the choice made here wins', () => {
    let change: (e: { matches: boolean }) => void = () => {}
    vi.stubGlobal('matchMedia', () => ({ addEventListener: (_: string, cb: typeof change) => { change = cb } }))
    document.documentElement.dataset.motion = 'full'
    followSystem()
    change({ matches: true })
    expect([isCalm(), motion.value, localStorage.getItem('tw-motion')]).toEqual([true, 'calm', null])
    change({ matches: false })
    expect([isCalm(), localStorage.getItem('tw-motion')]).toEqual([false, null])
    setMotion('full')
    change({ matches: true })
    expect(isCalm()).toBe(false)
    vi.unstubAllGlobals()
  })

  it('works when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('denied') })
    expect(() => setMotion('calm')).not.toThrow()
    expect(isCalm()).toBe(true)
  })
})
