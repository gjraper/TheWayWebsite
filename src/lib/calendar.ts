/**
 * Calendar engine for the Calendar chapter — pure, framework-free, SSR-safe.
 *
 * - Expands church events (one-off, weekly, monthly "nth weekday") into dated occurrences.
 * - Month-grid and date/time formatting helpers for the page.
 * - Serialises events to iCalendar (RFC 5545) for the generated `/calendar/*.ics` files.
 *
 * All date math works on plain calendar dates ("YYYY-MM-DD") using UTC-based `Date`
 * arithmetic, so results never depend on the timezone of the machine running it.
 *
 * The date basics (parseDate, makeDate, daysInMonth, formatDate) live in ./dates.ts so pages that
 * only print a date don't pull this engine into the shared bundle; they are re-exported here.
 *
 * IMPORTANT: relative imports only — `vite.config.ts` imports this file and has no `@/` alias.
 */

import { daysInMonth, formatDate, fromUTC, isDateShaped, makeDate, pad2, parseDate, toUTC } from './dates'

export { daysInMonth, formatDate, makeDate, parseDate }

export type EventCategory = 'worship' | 'study' | 'prayer' | 'community' | 'special'

export type Repeat =
  | { freq: 'weekly' }
  | { freq: 'monthly'; weekday: 0 | 1 | 2 | 3 | 4 | 5 | 6; nth: 1 | 2 | 3 | 4 | 5 | -1 }

export interface ChurchEvent {
  /** Stable slug (a-z, 0-9, hyphens) — used for the UID and the `/calendar/<id>.ics` file name. */
  id: string
  title: string
  /** YYYY-MM-DD — first occurrence (for repeats: the series never starts before this date). */
  date: string
  /** HH:MM, 24-hour, America/Chicago. Omit (or set allDay) for an all-day event. */
  start?: string
  /** HH:MM, 24-hour, same day as start. */
  end?: string
  allDay?: boolean
  location?: string
  description?: string
  /** Link for the event (e.g. the livestream) — written as the .ics URL property, not shown on the page. */
  url?: string
  category?: EventCategory
  repeat?: Repeat
  /** YYYY-MM-DD, inclusive — last possible date of a repeating series. */
  until?: string
  /** YYYY-MM-DD dates on which a repeating event does not take place. They stay on the page, as cancelled. */
  exceptions?: string[]
  /** Called off altogether. It stays on the page and in the .ics files, marked as cancelled. */
  cancelled?: boolean
  /**
   * Unconfirmed (pencilled in). Shown on the Calendar page (marked "to be confirmed"), but
   * excluded from the .ics files (`calendarFiles`) and the page's schema.org JSON-LD, so
   * subscribers and search engines only ever see confirmed events.
   */
  draft?: boolean
}

/** What "Next service" has to know of a service that is not the Sunday one (content/specialServices.ts). */
export type SpecialService = Pick<ChurchEvent, 'date' | 'end' | 'title'> & { start: string }

export interface Occurrence {
  event: ChurchEvent
  /** YYYY-MM-DD */
  date: string
  /** It was to be on this date and does NOT take place. Whoever shows it must say so. */
  cancelled?: true
}

export interface MonthGridDay {
  /** YYYY-MM-DD */
  date: string
  /** Day of the month, 1–31. */
  day: number
  /** 0 = Sunday … 6 = Saturday */
  weekday: number
  /** False for the leading/trailing days that belong to the previous/next month. */
  inMonth: boolean
}

/** The church's timezone; every event time is wall-clock time here. */
export const TIMEZONE = 'America/Chicago'

/* ------------------------------------------------------------------------------------------ */
/* Plain calendar-date arithmetic                                                              */
/* ------------------------------------------------------------------------------------------ */

const DAY_MS = 86_400_000
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/

/** Day of the week for a date: 0 = Sunday … 6 = Saturday. */
export function weekdayOf(date: string): number {
  return new Date(toUTC(date)).getUTCDay()
}

/** Add (or subtract) whole days. */
export function addDays(date: string, days: number): string {
  return fromUTC(new Date(toUTC(date) + days * DAY_MS))
}

/** Shift a year/month pair by `delta` months (month 1–12). */
export function addMonths(year: number, month: number, delta: number): { year: number; month: number } {
  const index = year * 12 + (month - 1) + delta
  return { year: Math.floor(index / 12), month: (index % 12 + 12) % 12 + 1 }
}

/** The `nth` (1–5, or -1 = last) `weekday` of a month, or null if that month has no such day. */
export function nthWeekdayOfMonth(year: number, month: number, weekday: number, nth: number): string | null {
  const last = daysInMonth(year, month)
  if (nth === -1) {
    const lastWeekday = new Date(Date.UTC(year, month - 1, last)).getUTCDay()
    return makeDate(year, month, last - ((lastWeekday - weekday + 7) % 7))
  }
  const firstWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay()
  const day = 1 + ((weekday - firstWeekday + 7) % 7) + (nth - 1) * 7
  return day <= last ? makeDate(year, month, day) : null
}

/**
 * Today's date ("YYYY-MM-DD") as seen in `timeZone` (default: the church's timezone).
 * Used at build time for `__BUILD_DATE__`. Never call it during render (hydration mismatch).
 */
export function todayIn(timeZone: string = TIMEZONE, now: Date = new Date()): string {
  return dateInZone(now, timeZone)
}

/** The visitor's local date ("YYYY-MM-DD") for an instant. Client-only (`onMounted`). */
export function localDate(now: Date = new Date()): string {
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`
}

function dateInZone(instant: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(instant)
  const get = (type: string) => parts.find(p => p.type === type)?.value ?? ''
  return `${get('year')}-${get('month')}-${get('day')}`
}

/* ------------------------------------------------------------------------------------------ */
/* Expanding events into occurrences                                                           */
/* ------------------------------------------------------------------------------------------ */

/** Dates (within the inclusive range) of `event`, called-off ones included, ascending. */
function eventDates(event: ChurchEvent, from: string, to: string): string[] {
  const first = event.date
  parseDate(first) // validate
  const last = event.until && event.until < to ? event.until : to
  const lower = first > from ? first : from
  if (lower > last) return []

  const out: string[] = []
  const push = (d: string) => {
    if (d >= lower && d <= last) out.push(d)
  }

  const repeat = event.repeat
  if (!repeat) {
    push(first)
  } else if (repeat.freq === 'weekly') {
    // Same weekday as the first occurrence; first date on/after `lower`.
    const offset = (weekdayOf(first) - weekdayOf(lower) + 7) % 7
    for (let d = addDays(lower, offset); d <= last; d = addDays(d, 7)) push(d)
  } else {
    const start = parseDate(lower)
    const end = parseDate(last)
    let ym = { year: start.year, month: start.month }
    while (ym.year < end.year || (ym.year === end.year && ym.month <= end.month)) {
      const d = nthWeekdayOfMonth(ym.year, ym.month, repeat.weekday, repeat.nth)
      if (d) push(d)
      ym = addMonths(ym.year, ym.month, 1)
    }
  }
  return out
}

/** Sort key for a start time: all-day / untimed events come first on a day. */
const startKey = (e: ChurchEvent) => (e.allDay || !e.start ? '' : e.start)

/**
 * Every occurrence of `events` between `from` and `to` (inclusive, "YYYY-MM-DD"), expanding
 * repeats and honouring `until`. Sorted by date, then start time, then title. A date that was called
 * off is in its place with `cancelled: true`: a visitor who looks for it must find out that it is off.
 */
export function occurrences(events: readonly ChurchEvent[], from: string, to: string): Occurrence[] {
  parseDate(from)
  parseDate(to)
  const out: Occurrence[] = []
  for (const event of events) {
    for (const date of eventDates(event, from, to)) {
      const off = event.cancelled || (event.repeat && event.exceptions?.includes(date))
      out.push(off ? { event, date, cancelled: true } : { event, date })
    }
  }
  return out.sort(
    (a, b) =>
      cmp(a.date, b.date) || cmp(startKey(a.event), startKey(b.event)) || cmp(a.event.title, b.event.title),
  )
}

/**
 * Plain code-point comparison. Not `localeCompare`: ICU collation is ~100× slower and this sort
 * runs while the Calendar page renders during a page turn (dates/times are ASCII anyway).
 */
const cmp = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0)

/**
 * The next `count` occurrences on or after `from` (called-off ones too, marked `cancelled`),
 * looking ahead at most `horizonDays`.
 */
export function upcoming(
  events: readonly ChurchEvent[],
  from: string,
  count: number,
  horizonDays = 366,
): Occurrence[] {
  return occurrences(events, from, addDays(from, horizonDays)).slice(0, count)
}

/* ------------------------------------------------------------------------------------------ */
/* Month grid & formatting                                                                     */
/* ------------------------------------------------------------------------------------------ */

/**
 * Weeks (Sunday first) covering a month (month 1–12): 4–6 rows × 7 days, padded with the
 * trailing days of the previous month and leading days of the next (`inMonth: false`).
 * `minWeeks` appends further weeks of the next month (pass 6 for a grid whose height never changes).
 */
export function monthGrid(year: number, month: number, minWeeks = 0): MonthGridDay[][] {
  const first = makeDate(year, month, 1)
  const last = makeDate(year, month, daysInMonth(year, month))
  let d = addDays(first, -weekdayOf(first))
  const natural = addDays(last, 6 - weekdayOf(last))
  const padded = addDays(d, minWeeks * 7 - 1)
  const end = padded > natural ? padded : natural
  const weeks: MonthGridDay[][] = []
  while (d <= end) {
    const week: MonthGridDay[] = []
    for (let i = 0; i < 7; i++) {
      const { month: m, day } = parseDate(d)
      week.push({ date: d, day, weekday: i, inMonth: m === month })
      d = addDays(d, 1)
    }
    weeks.push(week)
  }
  return weeks
}

/** "09:00" → "9:00 am", "13:30" → "1:30 pm", "00:15" → "12:15 am". */
export function formatTime(time: string): string {
  const m = TIME_RE.exec(time)
  if (!m) throw new Error(`calendar: invalid time "${time}" (expected HH:MM)`)
  const h = Number(m[1])
  const h12 = h % 12 === 0 ? 12 : h % 12
  return `${h12}:${m[2]} ${h < 12 ? 'am' : 'pm'}`
}

/** "9:00 – 10:30 am" / "11:00 am – 12:30 pm" / "9:00 am"; empty string for all-day events. */
export function formatTimeRange(event: Pick<ChurchEvent, 'start' | 'end' | 'allDay'>): string {
  if (event.allDay || !event.start) return ''
  if (!event.end) return formatTime(event.start)
  const a = formatTime(event.start)
  const b = formatTime(event.end)
  const sameHalf = a.slice(-2) === b.slice(-2)
  return `${sameHalf ? a.slice(0, -3) : a} – ${b}`
}

const DAY_LABEL: Intl.DateTimeFormatOptions = { weekday: 'long', month: 'long', day: 'numeric' }
const DAY_LABEL_YEAR: Intl.DateTimeFormatOptions = { ...DAY_LABEL, year: 'numeric' }
const MONTH_LABEL: Intl.DateTimeFormatOptions = { month: 'long', year: 'numeric' }

/** "Sunday, December 6" (or "Sunday, December 6, 2026" with `withYear`). */
export function formatDayLabel(date: string, withYear = false, locale = 'en-US'): string {
  return formatDate(date, withYear ? DAY_LABEL_YEAR : DAY_LABEL, locale)
}

/**
 * Build the Intl formatters the Calendar page uses ahead of time. Constructing an
 * `Intl.DateTimeFormat` is slow (tens of ms on a throttled phone), so the Calendar chunk calls
 * this when it is loaded — during idle-time prefetch — instead of mid page turn.
 */
export function warmFormatters(locale = 'en-US'): void {
  const d = '2026-01-01'
  formatDayLabel(d, false, locale)
  formatDayLabel(d, true, locale)
  formatDate(d, MONTH_LABEL, locale)
}

/** "December 2026" for a month (month 1–12). */
export function formatMonth(year: number, month: number, locale = 'en-US'): string {
  return formatDate(makeDate(year, month, 1), MONTH_LABEL, locale)
}

/** Weekday names, Sunday first, e.g. `weekdayNames('short')` → ["Sun", "Mon", …]. */
export function weekdayNames(width: 'long' | 'short' | 'narrow' = 'short', locale = 'en-US'): string[] {
  // 2023-01-01 was a Sunday.
  return Array.from({ length: 7 }, (_, i) => formatDate(makeDate(2023, 1, 1 + i), { weekday: width }, locale))
}

/* ------------------------------------------------------------------------------------------ */
/* iCalendar (RFC 5545)                                                                        */
/* ------------------------------------------------------------------------------------------ */

export interface ICSOptions {
  /** Calendar name shown by subscribing apps (`X-WR-CALNAME`). Use for the whole feed. */
  calName?: string
  /** Page URL (`URL`) of every event that has none of its own. */
  url?: string
  /**
   * `DTSTAMP` for every event: "YYYY-MM-DD" (midnight UTC) or "YYYYMMDDTHHMMSSZ".
   * Pass the build date so output is reproducible; defaults to today (UTC).
   */
  dtstamp?: string
  /** Suggested refresh interval for subscribers, e.g. "PT12H" (`REFRESH-INTERVAL`, `X-PUBLISHED-TTL`). */
  refresh?: string
  /** The word put before the name of a cancelled event, for calendar apps that ignore its STATUS. */
  cancelledLabel?: string
}

const PRODID = '-//The Way Praise and Worship//Website//EN'
const UID_DOMAIN = 'thewaypraise'
const ID_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const ICS_DAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'] as const

/** America/Chicago, US rules since 2007 (copied from the original hand-written .ics). */
const VTIMEZONE = [
  'BEGIN:VTIMEZONE',
  `TZID:${TIMEZONE}`,
  'BEGIN:DAYLIGHT',
  'TZOFFSETFROM:-0600',
  'TZOFFSETTO:-0500',
  'TZNAME:CDT',
  'DTSTART:19700308T020000',
  'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU',
  'END:DAYLIGHT',
  'BEGIN:STANDARD',
  'TZOFFSETFROM:-0500',
  'TZOFFSETTO:-0600',
  'TZNAME:CST',
  'DTSTART:19701101T020000',
  'RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU',
  'END:STANDARD',
  'END:VTIMEZONE',
]

/** Escape a TEXT value: backslash, semicolon, comma and newlines. */
export function escapeText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r\n|\r|\n/g, '\\n')
}

const encoder = new TextEncoder()
const octets = (s: string) => encoder.encode(s).length

/**
 * Fold a content line to ≤ 75 octets per physical line (continuations start with one space),
 * never splitting a multi-byte UTF-8 character.
 */
export function foldLine(line: string): string {
  if (octets(line) <= 75) return line
  const parts: string[] = []
  let current = ''
  let size = 0
  let limit = 75
  for (const ch of line) {
    const n = octets(ch)
    if (size + n > limit) {
      parts.push(current)
      current = ''
      size = 0
      limit = 74 // the leading space of a continuation line counts toward 75
    }
    current += ch
    size += n
  }
  parts.push(current)
  return parts.join('\r\n ')
}

const icsDate = (date: string) => date.replace(/-/g, '')
const icsLocal = (date: string, time: string) => `${icsDate(date)}T${time.replace(':', '')}00`

/** Is a Chicago calendar date inside US daylight-saving time (by end of that day)? */
function chicagoDst(date: string): boolean {
  const { year } = parseDate(date)
  return date >= nthWeekdayOfMonth(year, 3, 0, 2)! && date < nthWeekdayOfMonth(year, 11, 0, 1)!
}

/**
 * ISO 8601 date-time with the church's UTC offset, e.g. "2026-12-06T09:00:00-06:00"
 * (CST) or "2026-07-05T09:00:00-05:00" (CDT). Used for schema.org `Event` dates.
 * The offset is decided per calendar day (exact for events after 02:00 on change-over days).
 */
export function chicagoDateTime(date: string, time: string): string {
  parseDate(date)
  if (!TIME_RE.test(time)) throw new Error(`calendar: invalid time "${time}" (expected HH:MM)`)
  return `${date}T${time}:00${chicagoDst(date) ? '-05:00' : '-06:00'}`
}

/** Site path of a generated calendar file (see vite/calendarPlugin.ts): `/calendar/<id>.ics`. */
export function icsPath(id: string): string {
  return `/calendar/${id}.ics`
}

/** The subscribable feed of every event. */
export const FEED_PATH = icsPath('all')

/** UNTIL for a TZID-anchored series must be UTC: 23:59:59 Chicago time on `until`, in UTC. */
function untilUTC(until: string): string {
  const hour = 23 + (chicagoDst(until) ? 5 : 6) - 24
  return `${icsDate(addDays(until, 1))}T${pad2(hour)}5959Z`
}

function normaliseStamp(stamp: string | undefined): string {
  if (!stamp) return `${icsDate(new Date().toISOString().slice(0, 10))}T000000Z`
  if (isDateShaped(stamp)) return `${icsDate(stamp)}T000000Z`
  if (/^\d{8}T\d{6}Z$/.test(stamp)) return stamp
  throw new Error(`calendar: invalid dtstamp "${stamp}"`)
}

/** First date ≥ event.date that matches the repeat rule (RFC 5545: DTSTART should be an instance). */
function firstInstance(event: ChurchEvent): string {
  if (event.repeat?.freq !== 'monthly') return event.date
  const horizon = addDays(event.date, 400)
  return eventDates(event, event.date, horizon)[0] ?? event.date
}

function validate(event: ChurchEvent): void {
  if (!ID_RE.test(event.id)) throw new Error(`calendar: invalid event id "${event.id}" (use a-z, 0-9, -)`)
  parseDate(event.date)
  if (event.until) parseDate(event.until)
  for (const x of event.exceptions ?? []) parseDate(x)
  for (const t of [event.start, event.end]) {
    if (t !== undefined && !TIME_RE.test(t)) throw new Error(`calendar: invalid time "${t}" in "${event.id}"`)
  }
}

function veventLines(event: ChurchEvent, stamp: string, opts: ICSOptions): string[] {
  validate(event)
  const timed = !event.allDay && !!event.start
  const date = firstInstance(event)
  const lines = ['BEGIN:VEVENT', `UID:${event.id}@${UID_DOMAIN}`, `DTSTAMP:${stamp}`]
  // The same event, one version further (none = 0): a calendar that already has it must take this one,
  // also when both were written on the same day and so have the same DTSTAMP.
  if (event.cancelled) lines.push('SEQUENCE:1', 'STATUS:CANCELLED')

  if (timed) {
    lines.push(`DTSTART;TZID=${TIMEZONE}:${icsLocal(date, event.start!)}`)
    if (event.end) lines.push(`DTEND;TZID=${TIMEZONE}:${icsLocal(date, event.end)}`)
  } else {
    lines.push(`DTSTART;VALUE=DATE:${icsDate(date)}`, `DTEND;VALUE=DATE:${icsDate(addDays(date, 1))}`)
  }

  const r = event.repeat
  if (r) {
    let rule = r.freq === 'weekly' ? `FREQ=WEEKLY;BYDAY=${ICS_DAYS[weekdayOf(date)]}` : `FREQ=MONTHLY;BYDAY=${r.nth}${ICS_DAYS[r.weekday]}`
    if (event.until) rule += `;UNTIL=${timed ? untilUTC(event.until) : icsDate(event.until)}`
    lines.push(`RRULE:${rule}`)
    for (const x of [...(event.exceptions ?? [])].sort()) {
      lines.push(timed ? `EXDATE;TZID=${TIMEZONE}:${icsLocal(x, event.start!)}` : `EXDATE;VALUE=DATE:${icsDate(x)}`)
    }
  }

  const label = event.cancelled && opts.cancelledLabel
  lines.push(`SUMMARY:${escapeText(label ? `${label}: ${event.title}` : event.title)}`)
  if (event.location) lines.push(`LOCATION:${escapeText(event.location)}`)
  if (event.description) lines.push(`DESCRIPTION:${escapeText(event.description)}`)
  const url = event.url ?? opts.url // an event may have only one
  if (url) lines.push(`URL:${url}`)
  if (event.category) lines.push(`CATEGORIES:${event.category.toUpperCase()}`)
  lines.push('END:VEVENT')
  return lines
}

/** Serialise events as an iCalendar document (CRLF line endings, folded, trailing CRLF). */
export function toICS(events: readonly ChurchEvent[], opts: ICSOptions = {}): string {
  const stamp = normaliseStamp(opts.dtstamp)
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', `PRODID:${PRODID}`, 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH']
  if (opts.calName) lines.push(`X-WR-CALNAME:${escapeText(opts.calName)}`, `X-WR-TIMEZONE:${TIMEZONE}`)
  if (opts.refresh) lines.push(`REFRESH-INTERVAL;VALUE=DURATION:${opts.refresh}`, `X-PUBLISHED-TTL:${opts.refresh}`)
  lines.push(...VTIMEZONE)
  for (const event of events) lines.push(...veventLines(event, stamp, opts))
  lines.push('END:VCALENDAR')
  return lines.map(foldLine).join('\r\n') + '\r\n'
}

/** Events that are confirmed (not `draft`) — the only ones published to .ics and JSON-LD. */
export function publishedEvents<T extends Pick<ChurchEvent, 'draft'>>(events: readonly T[]): T[] {
  return events.filter(e => !e.draft)
}

/**
 * Services on a single day, from `from` on, that "Next service" may name: they are certain, they take
 * place, and there is a time to come at. A prayer night or a meal is on the calendar, but it is no service.
 */
export function specialServicesFrom(events: readonly ChurchEvent[], from: string): SpecialService[] {
  return publishedEvents(events)
    .filter(e => (e.category === 'special' || e.category === 'worship') && !e.cancelled && !e.repeat && !e.allDay && e.start && e.date >= from)
    .map(({ date, start, end, title }) => ({ date, start: start!, end, title }))
}

/**
 * All generated calendar files, keyed by file name relative to `/calendar/`:
 * `all.ics` (the subscribable feed, named `feedName`) plus `<id>.ics` for every confirmed event.
 * Draft events are skipped entirely (no file, not in the feed). Throws on duplicate or unsafe ids.
 */
export function calendarFiles(
  events: readonly ChurchEvent[],
  opts: ICSOptions & { feedName?: string } = {},
): Record<string, string> {
  const { feedName, calName, refresh, ...single } = opts
  const files: Record<string, string> = {}
  const published = publishedEvents(events)
  for (const event of published) {
    if (event.id === 'all') throw new Error('calendar: "all" is reserved for the feed')
    if (files[`${event.id}.ics`]) throw new Error(`calendar: duplicate event id "${event.id}"`)
    files[`${event.id}.ics`] = toICS([event], single)
  }
  files['all.ics'] = toICS(published, { ...single, refresh, calName: feedName ?? calName })
  return files
}
