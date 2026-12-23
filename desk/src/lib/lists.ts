/** The lists of a page: what a new item starts with, which items are still empty, and what moved. */
import type { Field } from '../../../src/content/schema'
import { addDays, todayIn, weekdayOf } from '../../../src/lib/calendar'
import { blank, pair, type Value } from './change'

export type ListLike = Extract<Field, { type: 'list' | 'texts' }>

/** Lists with dates are newest first. */
export const newestFirst = (f: ListLike) => f.type === 'list' && f.fields.some(x => x.type === 'date')

/** What a new item starts with: empty, and dated last Sunday. */
export function fresh(f: ListLike): Value {
  const v = blank(f), today = todayIn()
  if (f.type === 'list') for (const x of f.fields) if (x.type === 'date') v[x.key] = addDays(today, -weekdayOf(today))
  return v
}
/** Nobody has written anything in it. (A date or a choice is there from the beginning.) */
export const untouched = (f: ListLike, item: Value): boolean =>
  f.type === 'texts' ? !String(item).trim() : f.fields.every(x => x.type === 'date' || x.type === 'choice' || !item?.[x.key] || !String(item[x.key]).trim())

/** The same page without the items that were added and never written in. An item of the website (`from`) that was emptied stays. */
export function filled(fields: Field[], value: Value, from: Value): Value {
  const out = { ...value }
  for (const f of fields) {
    if (f.type === 'group' && out[f.key]) out[f.key] = filled(f.fields, out[f.key], from?.[f.key])
    if ((f.type === 'list' || f.type === 'texts') && Array.isArray(out[f.key])) {
      let more = out[f.key].length - (from?.[f.key]?.length ?? 0)
      out[f.key] = out[f.key].filter((i: Value) => !(more > 0 && untouched(f, i) && more--))
    }
  }
  return out
}

/** A list in its new order. As few as possible are marked: moving one up does not mark all it passed. */
export function newOrder(f: ListLike, was: Value[], now: Value[]): { name: string; moved: boolean }[] {
  const from = new Map([...pair(f, was, now)].map(([i, j]) => [j, i]))
  // The longest run that kept its order stands still. `runs[n]` ends in the n-th item that was there before.
  const old = [...from.keys()].sort((a, b) => a - b), runs: number[][] = []
  old.forEach((j, n) => { runs.push([...runs.slice(0, n).filter(r => from.get(r.at(-1)!)! < from.get(j)!).reduce((a, b) => (b.length > a.length ? b : a), []), j]) })
  const still = new Set(runs.reduce((a, b) => (b.length > a.length ? b : a), []))
  return now.map((item, j) => ({ name: f.type === 'texts' ? String(item) : item[f.title] || `New ${f.item}`, moved: from.has(j) && !still.has(j) }))
}
