/**
 * Photographs: made smaller in the browser before they are sent, and kept on this device until then.
 * Drawing the photo again also removes what a phone hides in it, such as where it was taken.
 */
import { withoutHidden } from '../../server/image'

export const MAX_BYTES = 1_500_000
export const MAX_WIDTH = 1600
const MAX_HEIGHT = 2400

/** The size a photograph gets: never larger than it was. */
export function fit(width: number, height: number, scale = 1): { width: number; height: number } {
  const k = Math.min(1, MAX_WIDTH / width, MAX_HEIGHT / height) * scale
  return { width: Math.max(1, Math.round(width * k)), height: Math.max(1, Math.round(height * k)) }
}

/** What to try, best first, until the file is small enough. */
export const ATTEMPTS = [[1, 0.82], [1, 0.7], [0.8, 0.7], [0.6, 0.65], [0.45, 0.6]] as const

type Encode = (size: { width: number; height: number }, quality: number) => Promise<Blob>
export async function shrink(width: number, height: number, encode: Encode): Promise<{ blob: Blob; width: number; height: number }> {
  for (const [scale, quality] of ATTEMPTS) {
    const size = fit(width, height, scale)
    const blob = await encode(size, quality)
    if (blob.size <= MAX_BYTES) return { blob, ...size }
  }
  throw new Error('This photograph is too large, even after making it smaller. Please try another one.')
}

/** Safari adds a small hidden part of its own to a JPEG. The server refuses every hidden part. */
export const clean = async (blob: Blob): Promise<Blob> => (blob.type === 'image/jpeg'
  ? new Blob([withoutHidden(new Uint8Array(await blob.arrayBuffer())) as Uint8Array<ArrayBuffer>], { type: blob.type }) : blob)

export async function readPicture(file: File): Promise<{ blob: Blob; width: number; height: number }> {
  let bitmap: ImageBitmap
  try { bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' }) } catch {
    throw new Error('This file cannot be opened as a photograph. Please choose a JPEG or PNG picture.')
  }
  const canvas = document.createElement('canvas')
  try {
    return await shrink(bitmap.width, bitmap.height, async (size, quality) => {
      Object.assign(canvas, size)
      const pen = canvas.getContext('2d')!
      pen.fillStyle = '#fff' // behind see-through pictures, because JPEG has no transparency
      pen.fillRect(0, 0, size.width, size.height)
      pen.imageSmoothingQuality = 'high'
      pen.drawImage(bitmap, 0, 0, size.width, size.height)
      const as = (type: string) => new Promise<Blob | null>(done => canvas.toBlob(done, type, quality))
      // Safari cannot write WebP and quietly hands back a PNG instead.
      const webp = await as('image/webp')
      const blob = webp?.type === 'image/webp' ? webp : await as('image/jpeg')
      if (!blob) throw new Error('This photograph could not be prepared. Please try another one.')
      return clean(blob)
    })
  } finally { bitmap.close() }
}

export const extension = (blob: Blob) => (blob.type === 'image/webp' ? 'webp' : 'jpg')

export async function toBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer())
  let text = ''
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(text)
}

/* --- Kept on this device (IndexedDB), by person and file name --------------------------------------- */

const open = () => new Promise<IDBDatabase>((done, fail) => {
  const r = indexedDB.open('desk', 1)
  r.onupgradeneeded = () => r.result.createObjectStore('pictures')
  r.onsuccess = () => done(r.result)
  r.onerror = () => fail(r.error)
})
async function store<T>(mode: IDBTransactionMode, act: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open()
  try {
    return await new Promise<T>((done, fail) => {
      const t = db.transaction('pictures', mode), r = act(t.objectStore('pictures'))
      t.oncomplete = () => done(r.result)
      t.onerror = t.onabort = () => fail(t.error)
    })
  } finally { db.close() }
}
const keyOf = (who: string, name: string) => `${who}/${name}`
export const keepPicture = (who: string, name: string, blob: Blob) => store('readwrite', s => s.put(blob, keyOf(who, name)))
export const getPicture = (who: string, name: string) => store<Blob | undefined>('readonly', s => s.get(keyOf(who, name)))
export const pictureNames = async (who: string) => (await store('readonly', s => s.getAllKeys())).map(String).filter(k => k.startsWith(`${who}/`)).map(k => k.slice(who.length + 1))
export const dropPicture = (who: string, name: string) => store('readwrite', s => s.delete(keyOf(who, name)))
