/**
 * Values said in words: dates, times, how an event repeats, what changed.
 * Everything here is read by people, so it is written the way someone would say it.
 */
import { TOKENS, isDate, isTime, type Field, type Token } from '../../../src/content/schema'
import { occurrences, todayIn, weekdayOf, type ChurchEvent, type Repeat } from '../../../src/lib/calendar'
import { daysInMonth, formatDate, parseDate } from '../../../src/lib/dates'
import { serviceWords } from '../../../src/lib/serviceWords'

/* --- Dates and times ---------------------------------------------------------------------------- */

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const NTH: Record<number, string> = { 1: 'first', 2: 'second', 3: 'third', 4: 'fourth', 5: 'fifth', [-1]: 'last' }

/** “Saturday, December 19”, with the year when the day has passed or is in another year. */
export function dateWords(d: string, today = todayIn()): string {
  if (!isDate(d)) return ''
  return formatDate(d, { weekday: 'long', month: 'long', day: 'numeric', ...(d >= today && d.slice(0, 4) === today.slice(0, 4) ? {} : { year: 'numeric' }) })
}
/** Up to three dates by name, more as a number. */
export const datesWords = (dates: string[], today = todayIn()): string => (dates.length > 3 ? `${dates.length} dates` : list(dates.map(d => dateWords(d, today))))
/** The day on this device, for “today at 3:10pm”. The calendar and the blog go by the day at the church: todayIn(). */
export function localToday(now = new Date()): string {
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10)
}

/** 9am · 8:30pm · noon */
export function timeWords(t: string): string {
  if (!isTime(t)) return ''
  if (t === '12:00') return 'noon'
  if (t === '00:00') return 'midnight'
  const h = Number(t.slice(0, 2)), m = t.slice(3)
  return `${h % 12 || 12}${m === '00' ? '' : `:${m}`}${h < 12 ? 'am' : 'pm'}`
}
/** 7 to 8:30pm · 11am to 1pm · 10pm */
export function spanWords(start?: string, end?: string): string {
  if (!start || !isTime(start)) return ''
  const a = timeWords(start)
  if (!end || !isTime(end)) return a
  const b = timeWords(end)
  return `${/[ap]m$/.test(a) && a.slice(-2) === b.slice(-2) ? a.slice(0, -2) : a} to ${b}`
}

/** When something happened: “just now”, “today at 3:10pm”, “December 2”. */
export function whenWords(iso: string, now = new Date()): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const minutes = Math.floor((now.getTime() - d.getTime()) / 60_000)
  if (minutes < 2) return 'just now'
  if (minutes < 60) return `${minutes} minutes ago`
  const at = timeWords(`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`)
  const day = localToday(d)
  const ago = Math.round((Date.parse(localToday(now)) - Date.parse(day)) / 86_400_000)
  if (ago === 0) return `today at ${at}`
  if (ago === 1) return `yesterday at ${at}`
  if (ago < 7) return `on ${DAYS[d.getDay()]} at ${at}`
  return `on ${formatDate(day, { month: 'long', day: 'numeric', ...(ago > 300 ? { year: 'numeric' } : {}) })}`
}

/** The history’s lines as one sentence. Lines that all begin with “Undone: ” say so once. */
export function pastWords(what: string[]): string {
  const [, start] = what[0]?.match(/^(Undone: |Put back: |Confirmed: )/) ?? []
  return start && what.every(w => w.startsWith(start)) ? start + what.map(w => w.slice(start.length)).join(', ') : what.join(', ')
}

/* --- {tokens} ------------------------------------------------------------------------------------- */

interface Church { service: { start: string; end: string }; address: { street: string; city: string; region: string; postalCode: string } }

/** What each {token} turns into with these church facts, in the website's own words (src/content/fill.ts). */
export function tokenValues({ service: s, address: a }: Church): Record<Token, string> {
  const w = isTime(s.start) && isTime(s.end) ? serviceWords(s.start, s.end) : { timeShort: '…', timeLabel: '…', endShort: '…', earlyShort: '…' }
  return { time: w.timeShort, times: w.timeLabel, end: w.endShort, early: w.earlyShort, address: `${a.street}, ${a.city}, ${a.region} ${a.postalCode}` }
}
export const fill = (text: string, values: Record<Token, string>): string => text.replace(/\{(\w+)\}/g, (whole, name) => values[name as Token] ?? whole)
export const tokensIn = (text: string): Token[] => TOKENS.filter(t => text.includes(`{${t}}`))

/* --- Events ---------------------------------------------------------------------------------------- */

/** An event as the form has it: fields may still be empty. */
export type EventValue = Partial<Omit<ChurchEvent, 'id' | 'title' | 'date'>> & { id: string; title: string; date: string }

export function repeatWords(r: Repeat | undefined, date = '', today = todayIn()): string {
  if (!r) return isDate(date) ? `on ${dateWords(date, today)}` : ''
  if (r.freq === 'weekly') return isDate(date) ? `every ${DAYS[weekdayOf(date)]}` : 'every week'
  return `the ${NTH[r.nth]} ${DAYS[r.weekday]} of every month`
}

/** The ways an event on this date can repeat. A fifth Friday is offered as “the last”. */
export function repeatOptions(date: string, now?: Repeat): { label: string; value?: Repeat }[] {
  if (!isDate(date)) return [{ label: 'Never' }]
  const { year, month, day } = parseDate(date), weekday = weekdayOf(date) as 0
  const nth = Math.ceil(day / 7), name = DAYS[weekday]
  const monthly = (n: number) => ({ label: `Every month on the ${NTH[n]} ${name}`, value: { freq: 'monthly', weekday, nth: n } as Repeat })
  const out = [{ label: 'Never' }, { label: `Every week on ${name}`, value: { freq: 'weekly' } as Repeat }, ...(nth < 5 ? [monthly(nth)] : []), ...(day + 7 > daysInMonth(year, month) ? [monthly(-1)] : [])]
  // Something chosen earlier stays on the list, so opening the form never changes it.
  if (now?.freq === 'monthly' && !out.some(o => sameRepeat(o.value, now))) out.push({ label: `Every month on the ${NTH[now.nth]} ${DAYS[now.weekday]}`, value: now })
  return out
}
export const sameRepeat = (a?: Repeat, b?: Repeat): boolean =>
  a?.freq === b?.freq && (a?.freq !== 'monthly' || (b?.freq === 'monthly' && a.weekday === b.weekday && a.nth === b.nth))

/** The date moved: “first Friday” becomes “third Saturday”. “Last” stays “last” if it still can be. */
export function repeatFor(date: string, r?: Repeat): Repeat | undefined {
  if (r?.freq !== 'monthly' || !isDate(date)) return r
  const monthly = repeatOptions(date).filter(o => o.value?.freq === 'monthly').map(o => o.value!)
  return monthly.find(o => o.freq === 'monthly' && o.nth === r.nth) ?? monthly[0]
}

const list = (words: string[]) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`)

/** “Prayer Night, the first Friday of every month, 7 to 8:30pm, at 11010 Georgian Dr” */
export function eventSentence(e: EventValue, tokens?: Record<Token, string>, today = todayIn()): string {
  const place = e.location?.trim().replace('{address}', tokens ? tokens.address.split(',')[0]! : '{address}')
  const skipped = (e.exceptions ?? []).filter(d => d >= today).sort()
  return [
    e.title.trim() || 'This event',
    repeatWords(e.repeat, e.date, today),
    spanWords(e.start, e.end) || (e.date ? 'all day' : ''),
    place && `at ${tokens ? fill(place, tokens) : place}`,
    e.repeat && isDate(e.date) && e.date > today && `starting ${dateWords(e.date, today)}`,
    e.repeat && e.until && isDate(e.until) && `until ${dateWords(e.until, today)}`,
    e.cancelled ? 'cancelled' : e.repeat && skipped.length && `cancelled on ${datesWords(skipped, today)}`,
  ].filter(Boolean).join(', ')
}

/** Every date an event has between two days, with the ones that are called off marked. Half-filled events are left out. */
export function datesOf(events: EventValue[], from: string, to: string): { event: EventValue; date: string; off: boolean }[] {
  const whole = events.filter((e): e is ChurchEvent => isDate(e.date) && (!e.until || isDate(e.until)))
  return occurrences(whole, from, to).map(o => ({ event: o.event, date: o.date, off: !!o.cancelled }))
}

/* --- Any value -------------------------------------------------------------------------------------- */

/** A value as one readable text. */
export function show(f: Field, v: unknown): string {
  if (f.type === 'switch') return v ? 'Yes' : 'No'
  if (v === undefined || v === '' || v === null) return ''
  switch (f.type) {
    case 'date': return dateWords(v as string)
    case 'time': return timeWords(v as string)
    case 'choice': return f.options.find(o => o.value === v)?.label ?? ''
    case 'repeat': return repeatWords(v as Repeat)
    case 'dates': return (v as string[]).map(d => dateWords(d)).join('\n')
    case 'image': return `A photograph: ${(v as { alt?: string }).alt || 'not described yet'}`
    case 'texts': return (v as string[]).join('\n')
    case 'group': return f.fields.map(x => show(x, (v as Record<string, unknown>)[x.key])).filter(Boolean).join('\n')
    case 'list': return (v as Record<string, unknown>[]).map(item =>
      f.fields.some(x => x.key === 'repeat')
        ? [eventSentence(item as never), item.description, item.draft && 'Not confirmed yet'].filter(Boolean).join('\n')
        : f.fields.reduce((said, x) => {
            const words = show(x, item[x.key]), short = x.type !== 'long' && x.type !== 'url'
            return !words ? said : said ? said + (short ? ' · ' : '\n') + words : words
          }, '')).join('\n\n')
    default: return String(v)
  }
}

/* --- Marking the words that changed ------------------------------------------------------------------- */

export interface Piece { text: string; mark: boolean }

/** The two texts in pieces, the words that differ marked. */
export function wordDiff(before: string, after: string): { before: Piece[]; after: Piece[] } {
  const cut = (s: string) => s.match(/\s+|[^\s]+/g) ?? []
  const a = cut(before), b = cut(after)
  let start = 0, end = 0
  while (start < a.length && start < b.length && a[start] === b[start]) start++
  while (end < a.length - start && end < b.length - start && a.at(-1 - end) === b.at(-1 - end)) end++
  const x = a.slice(start, a.length - end), y = b.slice(start, b.length - end)
  const keepA = new Set<number>(), keepB = new Set<number>()
  // The longest run of words both have (LCS). Two whole books would take too long: then all of it is marked.
  if (x.length * y.length < 4_000_000) {
    const w = y.length + 1, t = new Uint16Array((x.length + 1) * w)
    for (let i = x.length - 1; i >= 0; i--) for (let j = y.length - 1; j >= 0; j--) t[i * w + j] = x[i] === y[j] ? t[(i + 1) * w + j + 1]! + 1 : Math.max(t[(i + 1) * w + j]!, t[i * w + j + 1]!)
    for (let i = 0, j = 0; i < x.length && j < y.length;) {
      if (x[i] === y[j]) { keepA.add(i++); keepB.add(j++) }
      else if (t[(i + 1) * w + j]! >= t[i * w + j + 1]!) i++
      else j++
    }
  }
  const pieces = (words: string[], keep: Set<number>, all: string[]): Piece[] => {
    const out: Piece[] = []
    const add = (text: string, mark: boolean) => { const p = out.at(-1); if (p?.mark === mark) p.text += text; else if (text) out.push({ text, mark }) }
    add(all.slice(0, start).join(''), false)
    // A space between two marked words is marked with them, so a changed phrase reads as one.
    words.forEach((word, i) => add(word, !keep.has(i) || (!word.trim() && i > 0 && i < words.length - 1 && !keep.has(i - 1) && !keep.has(i + 1))))
    add(all.slice(all.length - end).join(''), false)
    return out
  }
  return { before: pieces(x, keepA, a), after: pieces(y, keepB, b) }
}

/** Long unchanged stretches are cut to a few words at each side of what changed. */
export function shorten(pieces: Piece[], keep = 90): Piece[] {
  return pieces.map((p, i) => {
    if (p.mark || p.text.length < keep * 2.5) return p
    const head = i ? `${p.text.slice(0, keep).replace(/\S*$/, '')}…` : '', tail = i < pieces.length - 1 ? `…${p.text.slice(-keep).replace(/^\S*/, '')}` : ''
    return { text: head && tail ? `${head}\n${tail}` : head || tail || p.text, mark: false }
  })
}
