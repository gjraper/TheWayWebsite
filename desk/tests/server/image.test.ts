// @vitest-environment node
import { expect, it } from 'vitest'
import { inspect, withoutHidden } from '../../server/image'
import { jpeg, webp } from './fakes'

it('knows WebP and JPEG by their contents, and their real size', () => {
  expect(inspect(webp(1600, 900))).toEqual({ type: 'webp', width: 1600, height: 900 })
  expect(inspect(webp(1600, 900, [['ICCP', 'colours']]))).toEqual({ type: 'webp', width: 1600, height: 900 })
  expect(inspect(jpeg(1600, 900))).toEqual({ type: 'jpg', width: 1600, height: 900 })
  expect(inspect(jpeg(1600, 900, [[0xe2, 'ICC_PROFILE\0x']]))).toEqual({ type: 'jpg', width: 1600, height: 900 })
})

const text = (s: string) => new Uint8Array(Buffer.from(s, 'latin1'))
const cut = (b: Uint8Array, n: number) => b.subarray(0, b.length - n)
const more = (b: Uint8Array, s: string) => new Uint8Array(Buffer.concat([b, text(s)]))
it.each<[string, Uint8Array]>([
  ['WebP with a place', webp(9, 9, [['EXIF', 'GPS']])], ['WebP with XMP', webp(9, 9, [['XMP ', '<x/>']])], ['WebP with a part nobody knows', webp(9, 9, [['HTML', '<script>']])],
  ['JPEG with a place', jpeg(9, 9, [[0xe1, 'Exif\0\0GPS']])], ['JPEG with XMP', jpeg(9, 9, [[0xe1, 'http://ns.adobe.com/xap/1.0/\0']])], ['JPEG with captions', jpeg(9, 9, [[0xed, 'Photoshop 3.0']])],
  ['JPEG with a comment', jpeg(9, 9, [[0xfe, '<script>']])], ['JPEG with a second picture', jpeg(9, 9, [[0xe2, 'MPF\0']])], ['JPEG with something behind it', jpeg(9, 9, [], '<script>')],
  ['WebP with something behind it', more(webp(), '<script>')], ['half a WebP', cut(webp(), 9)], ['half a JPEG', cut(jpeg(), 5)],
  ['no size', jpeg(0, 0)], ['HTML', text('<!doctype html><script>')], ['SVG', text('<svg onload="x"/>')], ['GIF', text('GIF89a')], ['PNG', text('\x89PNG\r\n\x1a\n')],
  ['only a WebP beginning', text('RIFF\x04\0\0\0WEBP')], ['WebP beginning and HTML', text('RIFF\x20\0\0\0WEBP<script>alert(1)</script>')], ['nothing', new Uint8Array()], ['two bytes', new Uint8Array([0xff, 0xd8])],
])('refuses %s', (_, b) => expect(inspect(b)).toEqual(expect.any(String)))

it('takes the hidden parts out of a JPEG', () => {
  const clean = withoutHidden(jpeg(40, 30, [[0xe1, 'Exif\0\0GPS'], [0xfe, 'comment'], [0xe2, 'ICC_PROFILE\0x']]))
  expect(clean).toEqual(jpeg(40, 30, [[0xe2, 'ICC_PROFILE\0x']]))
  expect(inspect(clean)).toEqual({ type: 'jpg', width: 40, height: 30 })
})
