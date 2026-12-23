import { site } from '@/content/site'
import type { SpecialService } from '@/lib/calendar'

export type NextService = (
  | { state: 'live' | 'today' | 'tomorrow'; date: Date }
  | { state: 'days'; days: number; date: Date }
) & {
  /** The Sunday that would have been next, when it is called off. `date` is then that of another service. */
  off?: { date: Date; today: boolean }
  /** Which service it is, when it is not the Sunday one. */
  special?: { title: string; start: string }
}

const DAY = 24 * 60
const minutes = (hhmm: string) => { const [h = 0, m = 0] = hhmm.split(':').map(Number); return h * 60 + m }

/**
 * When is the next service, seen from Austin? Pure: pass the reader's `now`, the Sundays (YYYY-MM-DD)
 * that are called off, and the special services. Dates are at midnight UTC: format them with timeZone 'UTC'.
 */
export function nextService(now: Date, sundaysOff: readonly string[], specials: readonly SpecialService[] = []): NextService {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Chicago', hourCycle: 'h23',
      year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric',
    }).formatToParts(now).map(p => [p.type, Number(p.value)]),
  ) as Record<'year' | 'month' | 'day' | 'hour' | 'minute', number>
  const clock = parts.hour * 60 + parts.minute
  const dateIn = (days: number) => new Date(Date.UTC(parts.year, parts.month - 1, parts.day + days))
  // Today counts until the service is over, also when it is called off.
  let first = (7 - dateIn(0).getUTCDay()) % 7
  if (first === 0 && clock >= minutes(site.service.end24h)) first = 7
  let days = first
  while (sundaysOff.includes(dateIn(days).toISOString().slice(0, 10))) days += 7
  const off = days > first ? { date: dateIn(first), today: first === 0 } : undefined

  // A special service goes first if it begins before that Sunday's and is not over; an hour, if nobody said
  // how long it is. In minutes from the beginning of today: one that runs past midnight is still on.
  let start = days * DAY + minutes(site.service.start24h)
  let special: NextService['special']
  for (const s of specials) {
    const inDays = (Date.parse(s.date) - dateIn(0).getTime()) / 86_400_000
    const begins = inDays * DAY + minutes(s.start)
    const ends = s.end ? inDays * DAY + minutes(s.end) : begins + 60
    if (begins >= start || clock >= ends) continue
    start = begins
    days = inDays
    special = { title: s.title, start: s.start }
  }

  const date = dateIn(days)
  if (days < 1) return { state: clock < start ? 'today' : 'live', date, off, special }
  return days === 1 ? { state: 'tomorrow', date, off, special } : { state: 'days', days, date, off, special }
}
