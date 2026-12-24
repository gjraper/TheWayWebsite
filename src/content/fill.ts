import { fullAddress, site } from './site'

const facts = new Map([
  ['time', site.service.timeShort],
  ['times', site.service.timeLabel],
  ['end', site.service.endShort],
  ['early', site.service.earlyShort],
  ['address', fullAddress],
])

/**
 * The words of a data file with its {tokens} filled in from the church facts, all the way down.
 * `T` is what the page expects. It is stated, not taken from the file: src/content/schema.ts
 * guarantees the shape, and an edit to the words must never be a type error.
 * RELATIVE imports only: vite.config.ts reads this file (through events.ts).
 */
export function fill<T>(words: unknown): T {
  const go = (v: unknown): unknown =>
    typeof v === 'string' ? v.replace(/\{(\w+)\}/g, (whole, name: string) => facts.get(name) ?? whole)
      : Array.isArray(v) ? v.map(go)
        : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, go(x)])) : v
  return go(words) as T
}
