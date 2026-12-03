import { describe, expect, it } from 'vitest'
import { cssTimeMs, curlPose, easeTurn } from '@/composables/pageCurl'

describe('page curl geometry', () => {
  const R = 100
  it('keeps paper left of the fold flat', () => {
    expect(curlPose(200, 500, R)).toEqual({ dx: 0, z: 0, theta: 0 })
  })
  it('bends paper on the cylinder up toward the reader', () => {
    const quarter = curlPose(500 + (Math.PI * R) / 2, 500, R)
    expect(quarter.theta).toBeCloseTo(Math.PI / 2)
    expect(quarter.z).toBeCloseTo(R)
    expect(quarter.dx + 500 + (Math.PI * R) / 2).toBeCloseTo(500 + R) // sits at the top of the curl
  })
  it('lays paper past half a turn face-down, travelling back left', () => {
    const p = curlPose(500 + Math.PI * R + 50, 500, R)
    expect(p.theta).toBe(Math.PI)
    expect(p.z).toBe(2 * R)
    expect(500 + Math.PI * R + 50 + p.dx).toBeCloseTo(450)
  })
  it('is continuous across the cylinder boundaries (no tearing)', () => {
    const fold = 300
    for (const edge of [fold, fold + Math.PI * R]) {
      const a = curlPose(edge - 0.001, fold, R)
      const b = curlPose(edge + 0.001, fold, R)
      expect(Math.abs(a.dx - b.dx)).toBeLessThan(0.01)
      expect(Math.abs(a.z - b.z)).toBeLessThan(0.01)
    }
  })
  it('eases from 0 to 1, moving immediately (no laggy ease-in)', () => {
    expect(easeTurn(0)).toBe(0)
    expect(easeTurn(1)).toBe(1)
    expect(easeTurn(0.1)).toBeGreaterThan(0.15)
    for (let i = 0; i < 20; i++) expect(easeTurn((i + 1) / 20)).toBeGreaterThan(easeTurn(i / 20))
  })
})

describe('cssTimeMs', () => {
  it('reads ms and s (the minifier turns 1300ms into 1.3s)', () => {
    expect(cssTimeMs('1300ms', 0)).toBe(1300)
    expect(cssTimeMs(' 1.3s', 0)).toBe(1300)
    expect(cssTimeMs('nonsense', 900)).toBe(900)
  })
})
