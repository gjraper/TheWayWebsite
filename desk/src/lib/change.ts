/**
 * What changed between two versions of a page, field by field, and how to join two people's work.
 * Pure: works on the plain values in src/content/data and the fields of the rulebook.
 *
 * List items have no permanent name (events do), so `pair` decides which item is which.
 */
import type { Doc, Field } from '../../../src/content/schema'
import { dateWords, datesWords, show } from './words'

/** A value from a content file. Its shape is given by the rulebook, not by TypeScript. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Value = any
type ListField = Extract<Field, { type: 'list' | 'texts' }>

export const clone = <T>(v: T): T => (v === undefined ? v : JSON.parse(JSON.stringify(v)))
export const get = (v: Value, at: string[]): Value => at.reduce((o, k) => o?.[k], v)
export function set(v: Value, at: string[], to: Value) {
  const o = get(v, at.slice(0, -1)), k = at.at(-1)!
  if (to === undefined) delete o[k]
  else o[k] = to
}

export function same(a: Value, b: Value): boolean {
  if (a === b) return true
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b || Array.isArray(a) !== Array.isArray(b)) return false
  const keys = Object.keys(a)
  return keys.length === Object.keys(b).length && keys.every(k => Object.hasOwn(b, k) && same(a[k], b[k]))
}

/** How it is saved: fields in the order of the rulebook, no stray spaces, nothing empty that may be left out. */
export function tidy(fields: Field[], value: Value): Value {
  const out: Value = {}
  for (const f of fields) {
    let v = value?.[f.key]
    if (typeof v === 'string') v = f.type === 'markdown' ? v.replace(/\r\n?/g, '\n').replace(/[ \t]+$/gm, '').trim() : v.trim()
    if (f.type === 'group') v = tidy(f.fields, v)
    if (f.type === 'list' && Array.isArray(v)) v = v.map(i => tidy(f.fields, i))
    if (f.type === 'texts' && Array.isArray(v)) v = v.map(t => String(t).trim())
    if (f.type === 'dates' && Array.isArray(v)) v = [...new Set(v)].sort()
    if (f.type === 'image' && v?.alt) v = { ...v, alt: v.alt.trim() }
    if (v === undefined || (f.optional && (v === '' || v === null || v === false || (Array.isArray(v) && !v.length)))) continue
    out[f.key] = v
  }
  return out
}

/** An item nobody has written in yet. */
export const blank = (f: ListField): Value =>
  f.type === 'texts' ? '' : Object.fromEntries(f.fields.filter(x => !x.optional).map(x => [x.key, x.type === 'choice' ? x.options[0]!.value : x.type === 'list' || x.type === 'texts' ? [] : '']))

/** How much two items have in common, 0 to 1. */
function alike(a: Value, b: Value): number {
  if (typeof a === 'string' && typeof b === 'string') {
    const x = new Set(a.toLowerCase().split(/\s+/)), y = new Set(b.toLowerCase().split(/\s+/))
    return (2 * [...x].filter(w => y.has(w)).length) / (x.size + y.size)
  }
  const keys = Object.keys(a ?? {})
  return keys.length ? keys.filter(k => same(a[k], b?.[k])).length / keys.length : 0
}

/** Which item of `a` is which item of `b`: place in a → place in b. Items without a partner are left out. */
export function pair(f: ListField, a: Value[], b: Value[]): Map<number, number> {
  const out = new Map<number, number>()
  const free = new Set(b.keys())
  const take = (hit: (x: Value, y: Value, i: number, j: number) => boolean) => a.forEach((x, i) => {
    if (out.has(i)) return
    for (const j of free) if (hit(x, b[j], i, j)) { out.set(i, j); free.delete(j); return }
  })
  if (f.type === 'list' && f.fields.some(x => x.key === 'id')) { take((x, y) => x.id === y.id); return out }
  take((x, y, i, j) => i === j && same(x, y))
  take(same)
  if (f.type === 'list') take((x, y) => x[f.title] === y[f.title])
  take((x, y) => alike(x, y) >= 0.5)
  if (a.length === b.length) take((_x, _y, i, j) => i === j)
  return out
}

export interface Change {
  /** The field it is about (in the new version), for the link to it. */
  at: string[]
  /** Its place in words: “Your first Sunday · Worship”. */
  where: string
  label: string
  kind: 'text' | 'value' | 'added' | 'removed' | 'order'
  before?: string
  after?: string
  /** One plain sentence, to show instead of before and after. */
  say?: string
  /** The same in a few words, for the history: “Prayer Night: starts”. */
  brief?: string
  /** Put this one change back, in a copy of the new version. */
  revert: (value: Value) => void
}

const nameOf = (f: ListField, item: Value) => (f.type === 'texts' ? String(item).split(/\s+/).slice(0, 6).join(' ') : item[f.title]) || `New ${f.item}`
/** After a name and a colon: “Starts” → “starts”, but “ZIP code” and “Sunday …” stay. */
const low = (s: string) => (/^(?!Sunday|Facebook|Bible)[A-Z][a-z ]/.test(s) ? s[0]!.toLowerCase() + s.slice(1) : s)
const cut = (s: string) => (s.length > 60 ? `${s.slice(0, 60).trim()}…` : s)

/** What a switch or a called-off date means for visitors. `item` is the event it belongs to; Sunday Worship has no date. */
function told(f: Field, x: Value, y: Value, item: Value): { say: string; brief: string } | undefined {
  const name = item.title || 'This event', one = [name, !item.repeat && dateWords(item.date ?? '')].filter(Boolean).join(', ')
  if (f.key === 'draft') return y
    ? { say: `${name} is not confirmed any more. The website shows “To be confirmed”, and it is not sent to people’s phones.`, brief: `${name}: not confirmed yet` }
    : { say: `${name} is now confirmed. “To be confirmed” goes away, and it is sent to people’s phones.`, brief: `${name}: confirmed` }
  if (f.key === 'cancelled') return y
    ? { say: `Cancelled: ${one}. The website shows it crossed out.`, brief: `${name}: cancelled` }
    : { say: `On again: ${one}.`, brief: `${name}: on again` }
  if (f.key !== 'exceptions' || (item.date !== undefined && !item.repeat)) return
  const only = (a: string[] = [], b: string[] = []) => a.filter(d => !b.includes(d)), off = only(y, x), on = only(x, y)
  if (!off.length && !on.length) return
  return {
    say: [...off.map(d => `Cancelled: ${name}, ${dateWords(d)}.`), off.length && `The website shows ${off.length > 1 ? 'these dates' : 'it'} crossed out.`, ...on.map(d => `On again: ${name}, ${dateWords(d)}.`)].filter(Boolean).join(' '),
    brief: `${name}: ${[off.length && `cancelled on ${datesWords(off)}`, on.length && `on again on ${datesWords(on)}`].filter(Boolean).join(', ')}`,
  }
}
const rising = (n: number[]) => n.every((x, i) => !i || n[i - 1]! < x)

export function diff(fields: Field[], a: Value, b: Value, at: string[] = [], where: string[] = []): Change[] {
  const out: Change[] = []
  for (const f of fields) {
    const x = a?.[f.key], y = b?.[f.key], here = [...at, f.key]
    if (same(x, y) || (f.type === 'switch' && !x === !y)) continue
    const name = cut(where.at(-1) ?? ''), brief = name ? `${/[?!.…]$/.test(name) ? `“${name}”` : name}: ${low(f.label)}` : f.label
    const add = (c: Omit<Change, 'at' | 'where' | 'label'> & { at?: string[]; label?: string }) => out.push({ at: here, where: where.join(' · '), label: f.label, brief: c.label ?? brief, ...c })
    if (f.type === 'group') { out.push(...diff(f.fields, x, y, here, [...where, f.label])); continue }
    if ((f.type !== 'list' && f.type !== 'texts') || !Array.isArray(x) || !Array.isArray(y)) {
      const words = f.type === 'text' || f.type === 'long' || f.type === 'markdown'
      add({ kind: words ? 'text' : 'value', before: show(f, x), after: show(f, y), ...told(f, x, y, b), revert: v => set(v, here, clone(x)) })
      continue
    }
    const pairs = pair(f, x, y), used = new Set(pairs.values())
    for (const [i, j] of [...pairs].sort((p, q) => p[1] - q[1])) {
      const spot = [...here, String(j)]
      if (f.type === 'list') out.push(...diff(f.fields, x[i], y[j], spot, [...where, f.label, nameOf(f, y[j])]))
      else if (x[i] !== y[j]) add({ at: spot, kind: 'text', before: x[i], after: y[j], revert: v => set(v, spot, x[i]) })
    }
    y.forEach((item, j) => {
      if (!used.has(j)) add({ at: [...here, String(j)], kind: 'added', label: `New ${f.item}: ${nameOf(f, item)}`, after: show(f, [item]), revert: v => { get(v, here).splice(j, 1) } })
    })
    x.forEach((item, i) => {
      if (!pairs.has(i)) add({ kind: 'removed', label: `${f.item[0]!.toUpperCase()}${f.item.slice(1)} removed: ${nameOf(f, item)}`, before: show(f, [item]), revert: v => { get(v, here).splice(i, 0, clone(item)) } })
    })
    const order = [...pairs].sort((p, q) => p[0] - q[0]).map(p => p[1])
    if (!rising(order)) {
      const names = (js: number[]) => js.map(j => nameOf(f, y[j])).join(', then ')
      const now = [...order].sort((p, q) => p - q)
      add({ kind: 'order', label: `${f.label}: new order`, before: names(order), after: names(now), revert: v => { const l = get(v, here), was = order.map(j => l[j]); now.forEach((j, n) => { l[j] = was[n] }) } })
    }
  }
  return out
}

/** What changed, in a few words each: ["Prayer Night: starts", "Midweek Bible Study: cancelled on Wednesday, December 23"].
 *  Nothing for something that is new or gone: its title says it. */
export function summary(doc: Doc, before: Value, after: Value): string[] {
  if (!before || !after) return []
  const all = [...new Set(diff(doc.fields, before, after).map(c => c.brief!))]
  return all.length > 7 ? [...all.slice(0, 6), `and ${all.length - 6} more`] : all
}

/* --- Two people changed the same page ------------------------------------------------------------ */

export interface Clash { id: string; where: string; label: string; mine: string; theirs: string }
export type Choice = 'mine' | 'theirs'

/**
 * Join my version and theirs; both began as `from`. What only one of us changed is taken as it is.
 * Where both changed the same field differently, `choices` decides, and it is listed in `clashes`.
 */
export function merge(fields: Field[], from: Value, mine: Value, theirs: Value, choices: Record<string, Choice> = {}, at: string[] = [], where: string[] = []): { value: Value; clashes: Clash[] } {
  const clashes: Clash[] = []
  const pick = <T>(id: string[], label: string, m: T, t: T, words: (v: T) => string, path = where): T => {
    clashes.push({ id: id.join('.'), where: path.join(' · '), label, mine: words(m), theirs: words(t) })
    return choices[id.join('.')] === 'theirs' ? t : m
  }
  const value: Value = {}
  for (const f of fields) {
    const o = from?.[f.key], m = mine?.[f.key], t = theirs?.[f.key], here = [...at, f.key]
    let v: Value
    if (same(m, t) || same(o, t)) v = m
    else if (same(o, m)) v = t
    else if (f.type === 'group') {
      const r = merge(f.fields, o, m, t, choices, here, [...where, f.label])
      v = r.value; clashes.push(...r.clashes)
    } else if (f.type === 'dates') {
      // Two people who call off different days never have to choose.
      const [was, a, b]: string[][] = [o ?? [], m ?? [], t ?? []]
      v = [...new Set([...a, ...b])].filter(d => (was.includes(d) ? a.includes(d) && b.includes(d) : true)).sort()
      if (!v.length) v = undefined
    } else if ((f.type === 'list' || f.type === 'texts') && [o, m, t].every(Array.isArray)) {
      const toM = pair(f, o, m), toT = pair(f, o, t)
      const one = (item: Value) => (item === undefined ? 'Removed' : show(f, [item]))
      /** One item of `from`, joined. undefined = gone. */
      const join = (i: number): Value => {
        const x = m[toM.get(i) ?? -1], y = t[toT.get(i) ?? -1], id = [...here, String(i)]
        if (same(x, y) || same(o[i], y)) return x
        if (same(o[i], x)) return y
        if (x === undefined || y === undefined || f.type === 'texts') return pick(id, nameOf(f, o[i]), x, y, one, [...where, f.label])
        const r = merge(f.fields, o[i], x, y, choices, id, [...where, f.label, nameOf(f, x)])
        clashes.push(...r.clashes)
        return r.value
      }
      // Whoever moved items sets the order; the other's new items go in behind the item they followed.
      const moved = !rising([...toM].sort((p, q) => p[0] - q[0]).map(p => p[1]))
      const [lead, toLead, rest, toRest] = moved ? [m, toM, t, toT] : [t, toT, m, toM]
      const flip = (map: Map<number, number>) => new Map([...map].map(([i, j]) => [j, i]))
      const leadIs = flip(toLead), restIs = flip(toRest)
      const items: { from?: number; item: Value }[] = lead.map((item: Value, j: number) => ({ from: leadIs.get(j), item }))
      rest.forEach((item: Value, j: number) => {
        const i = restIs.get(j)
        if (i !== undefined ? toLead.has(i) : items.some(x => x.from === undefined && same(x.item, item))) return
        let before = -1
        if (j > 0) { const p = restIs.get(j - 1); before = items.findIndex(x => (p !== undefined ? x.from === p : same(x.item, rest[j - 1]))) }
        items.splice(before + 1, 0, { from: i, item })
      })
      v = items.map(x => (x.from === undefined ? x.item : join(x.from))).filter(x => x !== undefined)
    } else v = pick(here, f.label, m, t, x => show(f, x))
    if (v !== undefined) value[f.key] = clone(v)
  }
  return { value, clashes }
}

/** Where a field of the published version is in the version being edited: items may have moved. null = gone. */
export function locate(doc: Doc, from: Value, value: Value, at: string[]): string[] | null {
  const out: string[] = []
  let fields = doc.fields
  for (let n = 0; n < at.length; n++) {
    const f = fields.find(x => x.key === at[n])
    if (!f) return null
    out.push(f.key); from = from?.[f.key]; value = value?.[f.key]
    if (f.type === 'group') { fields = f.fields; continue }
    if ((f.type !== 'list' && f.type !== 'texts') || n === at.length - 1) return out
    const k = at[++n]!
    const i = /^\d+$/.test(k) ? Number(k) : (from as Value[]).findIndex(x => x.id === k)
    const pairs = pair(f, from, value)
    let j = pairs.get(i)
    if (j === undefined && from[i]?.id === undefined) {
      // Nothing looks like it any more: if there is a new item, it was rewritten (server/toConfirm.ts decides the same).
      const taken = new Set(pairs.values()), free = [...(value as Value[]).keys()].filter(x => !taken.has(x))
      j = free.includes(i) ? i : free[0]
    }
    if (j === undefined) return null
    out.push(String(j)); from = from[i]; value = value[j]
    if (f.type === 'texts') return out
    fields = f.fields
  }
  return out
}
