/**
 * The questions nobody has answered yet (src/content/data/to-confirm.json) follow the words they
 * are about. Items of a list have no permanent name (events do), so when a list changes, each
 * question moves with its item. In doubt a question stays: asking twice is better than never.
 */
import { docs, type ToConfirm } from '../../src/content/schema.ts'
import { pair } from '../src/lib/change.ts'

/** The value of a page, by its id. */
export type Pages = (id: string) => any
export const sameSpot = (a: string[], b: string[]) => a.length === b.length && a.every((k, i) => k === b[i])

/** The same spot after a page changed `from` → `to`. null = it is gone. */
export function move(at: string[], from: Pages, to: Pages): string[] | null {
  let fields = docs.find(d => d.id === at[0])?.fields
  let a = from(at[0]!), b = to(at[0]!)
  const out = [at[0]!]
  for (let n = 1; n < at.length; n++) {
    const f = fields?.find(x => x.key === at[n])
    if (!f) return null
    a = a?.[f.key]; b = b?.[f.key]; out.push(f.key); fields = undefined
    if (b === undefined) return null
    if (f.type === 'group') fields = f.fields
    if ((f.type !== 'list' && f.type !== 'texts') || n === at.length - 1) continue
    if (!Array.isArray(a) || !Array.isArray(b)) return null
    const key = at[++n]!, named = a.findIndex(x => x?.id === key), i = named >= 0 ? named : /^\d+$/.test(key) ? Number(key) : -1
    if (i < 0 || i >= a.length) return null
    const pairs = pair(f, a, b)
    let j = pairs.get(i)
    if (j === undefined && a[i]?.id === undefined) {
      // No item looks like it any more. If there are items that came from nowhere, it was rewritten; else removed.
      const taken = new Set(pairs.values()), free = [...b.keys()].filter(k => !taken.has(k))
      j = free.includes(i) ? i : free[0]
    }
    if (j === undefined) return null
    a = a[i]; b = b[j]; out.push(b?.id ?? String(j))
    if (f.type === 'list') fields = f.fields
  }
  return out
}

/** The questions after a publish: answered ones go, the others follow their words. */
export function follow(list: ToConfirm[], changed: Set<string>, from: Pages, to: Pages): ToConfirm[] {
  return list.flatMap(q => {
    if (!changed.has(q.at[0]!)) return [q]
    const at = move(q.at, from, to)
    return at ? [{ ...q, at }] : []
  })
}

/** Undo for the questions: those the commit took away come back, those it brought go. */
export function restore(now: ToConfirm[], before: ToConfirm[], after: ToConfirm[], pages: { now: Pages; before: Pages; after: Pages; next: Pages }): ToConfirm[] {
  const has = (list: ToConfirm[], at: string[] | null, question: string) => !!at && list.some(q => q.question === question && sameSpot(q.at, at))
  const gone = before.filter(q => !has(after, move(q.at, pages.before, pages.after), q.question))
  const brought = after.filter(q => !has(before, move(q.at, pages.after, pages.before), q.question))
  const out: ToConfirm[] = []
  const add = (q: ToConfirm, from: Pages) => {
    const at = move(q.at, from, pages.next)
    if (at && !has(out, at, q.question)) out.push({ ...q, at })
  }
  for (const q of now) if (!has(brought, move(q.at, pages.now, pages.after), q.question)) add(q, pages.now)
  for (const q of gone) add(q, pages.before)
  return out
}
