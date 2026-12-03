/**
 * Plain calendar-date basics ("YYYY-MM-DD") — pure, framework-free, SSR-safe.
 *
 * Split out of ./calendar.ts so pages that only need to print a date (e.g. the Watch chapter's
 * sermon list) don't pull the whole calendar engine into the shared app bundle: the engine then
 * lives only in the lazy Calendar chunk (ARCHITECTURE §6 budget). ./calendar.ts re-exports
 * everything public here, so `@/lib/calendar` imports keep working.
 *
 * All arithmetic uses UTC-based `Date` values, so results never depend on the timezone of the
 * machine running it.
 *
 * IMPORTANT: relative imports only — `vite.config.ts` imports ./calendar.ts (and so this file)
 * and has no `@/` alias.
 */

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/

/** Is `value` shaped like "YYYY-MM-DD"? (Shape only — see `parseDate` for real validation.) */
export const isDateShaped = (value: string): boolean => DATE_RE.test(value)

/** Zero-pad to two digits. @internal shared with ./calendar.ts */
export const pad2 = (n: number): string => String(n).padStart(2, '0')

/** Parse "YYYY-MM-DD" into numbers (month 1–12). Throws on malformed input. */
export function parseDate(date: string): { year: number; month: number; day: number } {
  const m = DATE_RE.exec(date)
  const year = Number(m?.[1])
  const month = Number(m?.[2])
  const day = Number(m?.[3])
  if (!m || month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) {
    throw new Error(`calendar: invalid date "${date}" (expected YYYY-MM-DD)`)
  }
  return { year, month, day }
}

/** Build "YYYY-MM-DD" from numbers (month 1–12). Out-of-range values roll over like `Date.UTC`. */
export function makeDate(year: number, month: number, day: number): string {
  return fromUTC(new Date(Date.UTC(year, month - 1, day)))
}

/** "YYYY-MM-DD" of a UTC `Date`. @internal shared with ./calendar.ts */
export function fromUTC(d: Date): string {
  return `${String(d.getUTCFullYear()).padStart(4, '0')}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`
}

/** Midnight UTC (ms) of a "YYYY-MM-DD" date. @internal shared with ./calendar.ts */
export function toUTC(date: string): number {
  const { year, month, day } = parseDate(date)
  return Date.UTC(year, month - 1, day)
}

/** Number of days in a month (month 1–12). */
export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate()
}

/**
 * `Intl.DateTimeFormat` construction is far slower than formatting, and the Calendar page
 * formats dozens of dates per render — so formatters are built once per (locale, options).
 */
const formatters = new Map<string, Intl.DateTimeFormat>()

function formatter(locale: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = JSON.stringify([locale, options])
  let f = formatters.get(key)
  if (!f) formatters.set(key, (f = new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' })))
  return f
}

/**
 * Format a calendar date with `Intl` pinned to UTC, so the result is the same on the server,
 * in every visitor's browser and in every timezone. Default: "Sunday, December 6, 2026".
 */
export function formatDate(
  date: string,
  options: Intl.DateTimeFormatOptions = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' },
  locale = 'en-US',
): string {
  return formatter(locale, options).format(new Date(toUTC(date)))
}
