import { describe, expect, it } from 'vitest'
import { inspect } from '../../server/image'
import { LIMITS } from '../../server/types'
import { ATTEMPTS, MAX_BYTES, clean, fit, shrink, toBase64 } from '../../src/lib/picture'

describe('photographs', () => {
  it('are at most 1600 wide, keep their shape and are never made larger', () => {
    expect(fit(4032, 3024)).toEqual({ width: 1600, height: 1200 })
    expect(fit(800, 600)).toEqual({ width: 800, height: 600 })
    expect(fit(1000, 9000).height).toBeLessThanOrEqual(4000) // the rulebook's limit
  })
  it('are tried smaller until they fit, and the size told is the size made', async () => {
    const tried: number[] = []
    const p = await shrink(4000, 3000, async (s, q) => { tried.push(q); return new Blob([new Uint8Array(s.width > 1300 ? MAX_BYTES + 1 : 1000)]) })
    expect(tried).toHaveLength(3)
    expect(p).toMatchObject({ width: 1280, height: 960 })
  })
  it('that stay too large are refused in plain words', async () => {
    let n = 0
    await expect(shrink(4000, 3000, async () => { n++; return new Blob([new Uint8Array(MAX_BYTES + 1)]) })).rejects.toThrow('too large')
    expect(n).toBe(ATTEMPTS.length)
  })
  it('are not larger than the server takes', () => expect(MAX_BYTES).toBeLessThanOrEqual(LIMITS.imageBytes))
  it('lose what Safari hides in a JPEG, which the server would refuse', async () => {
    const jpeg = (hidden: number[]) => Uint8Array.from([0xff, 0xd8, ...hidden, 0xff, 0xc0, 0, 17, 8, 0, 30, 0, 40, 3, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1, 0xff, 0xda, 0, 2, 1, 2, 3, 0xff, 0xd9])
    const safari = jpeg([0xff, 0xe1, 0, 8, 0x45, 0x78, 0x69, 0x66, 0, 0])
    expect(inspect(safari)).toEqual(expect.any(String))
    const after = await clean(new Blob([safari], { type: 'image/jpeg' }))
    expect(after.type).toBe('image/jpeg')
    expect(inspect(new Uint8Array(await after.arrayBuffer()))).toEqual({ type: 'jpg', width: 40, height: 30 })
  })
  it('are sent whole', async () => {
    const bytes = Uint8Array.from({ length: 70_000 }, (_, i) => i % 256)
    expect(Buffer.from(await toBase64(new Blob([bytes])), 'base64').equals(Buffer.from(bytes))).toBe(true)
  })
})
