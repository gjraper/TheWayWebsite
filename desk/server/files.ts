/**
 * Which file belongs to which page, post or picture. The browser only ever names the page; the
 * paths are made here, and `writable` is asked once more just before anything is written.
 */
import { createHash } from 'node:crypto'
import { IMAGE_SRC, docs, isSlug, type Field } from '../../src/content/schema.ts'
import type { Ref } from './types.ts'

export const DATA = 'src/content/data', BLOG = 'src/content/blog', IMAGES = 'public/images/blog'
export const TO_CONFIRM = `${DATA}/to-confirm.json`

/** Every file the Desk may touch, or null for a name that is not one. */
export function pathOf(ref: Ref): string | null {
  if (ref.kind === 'doc') { const doc = docs.find(d => d.id === ref.id); return doc ? `${DATA}/${doc.id}.json` : null }
  if (ref.kind === 'post') return isSlug(ref.slug) ? `${BLOG}/${ref.slug}.json` : null
  return typeof ref.name === 'string' && IMAGE_SRC.test(`/images/blog/${ref.name}`) ? `${IMAGES}/${ref.name}` : null
}

/** The other way round. */
export function refOf(path: string): Ref | null {
  const cut = path.lastIndexOf('/'), dir = path.slice(0, cut), name = path.slice(cut + 1), bare = name.replace(/\.json$/, '')
  const ref: Ref | null = dir === DATA ? { kind: 'doc', id: bare } : dir === BLOG ? { kind: 'post', slug: bare } : dir === IMAGES ? { kind: 'image', name } : null
  return ref && pathOf(ref) === path ? ref : null
}
export const writable = (path: string) => path === TO_CONFIRM || refOf(path) !== null

/** What git calls a file with these bytes. */
export const gitId = (bytes: Uint8Array | string) => {
  const b = Buffer.from(bytes as Uint8Array)
  return createHash('sha1').update(`blob ${b.length}\0`).update(b).digest('hex')
}

/** As it is written: two spaces, fields in the order of the rulebook, a new line at the end. */
export const write = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`

const ORDER: Partial<Record<Field['type'], string[]>> = { image: ['src', 'width', 'height', 'alt'], repeat: ['freq', 'weekday', 'nth'] }
/** A value that passed `check`, with only the known fields, in order. */
export function inOrder(fields: Field[], value: any): any {
  const out: Record<string, unknown> = {}
  for (const f of fields) {
    if (!Object.hasOwn(value, f.key)) continue
    const v = value[f.key], keys = ORDER[f.type]
    out[f.key] = f.type === 'group' ? inOrder(f.fields, v)
      : f.type === 'list' ? v.map((item: unknown) => inOrder(f.fields, item))
        : keys ? Object.fromEntries(keys.filter(k => Object.hasOwn(v, k)).map(k => [k, v[k]])) : v
  }
  return out
}
