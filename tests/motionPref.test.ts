import { afterEach, describe, expect, it, vi } from 'vitest'
import { isCalm, motion, onMotionChange, setMotion, syncMotion } from '@/composables/motionPref'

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

  it('works when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('denied') })
    expect(() => setMotion('calm')).not.toThrow()
    expect(isCalm()).toBe(true)
  })
})
