/**
 * Is this file really a WebP or JPEG picture, how large is it, and does it hide anything?
 * Read from the bytes; the name and what the browser says about it do not count.
 * Only the parts a picture needs are let through, so nothing else can travel along in it.
 * Pure, so the screens can use `withoutHidden` before they send a picture.
 */
export interface Picture { type: 'webp' | 'jpg'; width: number; height: number }

const HIDDEN = 'This photograph still carries hidden details, such as the place it was taken. Please add it again.'
const BROKEN = 'This file is not a photograph the website can show. Please choose another one.'
const ascii = (b: Uint8Array, at: number, n: number) => String.fromCharCode(...b.subarray(at, at + n))

/** The picture, or a sentence that says what is wrong. */
export function inspect(b: Uint8Array): Picture | string {
  const found = ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 4) === 'WEBP' ? webp(b) : b[0] === 0xff && b[1] === 0xd8 ? jpeg(b) : BROKEN
  return typeof found === 'string' || (found.width > 0 && found.height > 0) ? found : BROKEN
}

function webp(b: Uint8Array): Picture | string {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength)
  const u24 = (at: number) => v.getUint16(at, true) | (b[at + 2]! << 16)
  if (v.getUint32(4, true) + 8 !== b.length) return BROKEN
  let canvas: Picture | undefined, image: Picture | undefined
  for (let at = 12; at < b.length;) {
    if (at + 8 > b.length) return BROKEN
    const name = ascii(b, at, 4), size = v.getUint32(at + 4, true), data = at + 8
    if (data + size > b.length) return BROKEN
    if (name === 'EXIF' || name === 'XMP ') return HIDDEN
    if (name === 'VP8X' && size === 10 && at === 12) canvas = { type: 'webp', width: u24(data + 4) + 1, height: u24(data + 7) + 1 }
    else if (name === 'VP8 ' && !image && size > 10 && u24(data + 3) === 0x2a019d) image = { type: 'webp', width: v.getUint16(data + 6, true) & 0x3fff, height: v.getUint16(data + 8, true) & 0x3fff }
    else if (name === 'VP8L' && !image && size > 5 && b[data] === 0x2f) {
      const bits = v.getUint32(data + 1, true)
      image = { type: 'webp', width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 }
    } else if (name !== 'ICCP' && name !== 'ALPH') return BROKEN
    at = data + size + (size & 1)
  }
  if (!image || (canvas && (canvas.width !== image.width || canvas.height !== image.height))) return BROKEN
  return image
}

/** A comment or an extra part of a JPEG, such as EXIF or XMP. Not JFIF (E0), a colour profile (E2) or Adobe's mark (EE). */
const hides = (b: Uint8Array, at: number) => {
  const mark = b[at + 1]!
  return mark === 0xfe || (mark >= 0xe1 && mark <= 0xef && mark !== 0xee && !(mark === 0xe2 && ascii(b, at + 4, 11) === 'ICC_PROFILE'))
}

/** The same JPEG without its hidden parts. A browser that writes JPEG (Safari) may add a small EXIF part of its own. */
export function withoutHidden(b: Uint8Array): Uint8Array {
  const keep = [b.subarray(0, 2)]
  let at = 2
  while (at + 4 <= b.length && b[at] === 0xff && b[at + 1] !== 0xda) {
    const end = at + 2 + ((b[at + 2]! << 8) | b[at + 3]!)
    if (!hides(b, at)) keep.push(b.subarray(at, end))
    at = end
  }
  keep.push(b.subarray(at))
  const out = new Uint8Array(keep.reduce((n, p) => n + p.length, 0))
  keep.reduce((n, p) => { out.set(p, n); return n + p.length }, 0)
  return out
}

function jpeg(b: Uint8Array): Picture | string {
  const u16 = (at: number) => (b[at]! << 8) | b[at + 1]!
  let size: Picture | undefined, drawn = false
  for (let at = 2; at + 1 < b.length;) {
    if (b[at] !== 0xff) return BROKEN
    const mark = b[at + 1]!
    if (mark === 0xff) { at++; continue }
    if (mark === 0xd9) return size && drawn && at + 2 === b.length ? size : BROKEN
    const length = u16(at + 2), data = at + 4
    if (!(length >= 2) || at + 2 + length > b.length) return BROKEN
    if (mark === 0xc0 || mark === 0xc1 || mark === 0xc2) {
      if (size) return BROKEN
      size = { type: 'jpg', height: u16(data + 1), width: u16(data + 3) }
    } else if (hides(b, at)) return HIDDEN
    // Left over: tables (DHT, DQT, DRI), JFIF (E0), Adobe (EE) and the start of the picture itself (DA).
    else if (![0xc4, 0xdb, 0xdd, 0xe0, 0xe2, 0xee, 0xda].includes(mark)) return BROKEN
    at += 2 + length
    if (mark === 0xda) {
      drawn = true
      // The picture's own data: FF 00 and FF D0 to D7 belong to it, any other mark ends it.
      while (at + 1 < b.length && !(b[at] === 0xff && b[at + 1] !== 0 && !(b[at + 1]! >= 0xd0 && b[at + 1]! <= 0xd7))) at++
    }
  }
  return BROKEN
}
