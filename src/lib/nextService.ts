import { site } from '@/content/site'

export type NextService = (
  | { state: 'live' | 'today' | 'tomorrow'; date: Date }
  | { state: 'days'; days: number; date: Date }
) & {
  /** The Sunday that would have been next, when it is called off. `date` is then a later one. */
  off?: { date: Date; today: boolean }
}

const minutes = (hhmm: string) => { const [h = 0, m = 0] = hhmm.split(':').map(Number); return h * 60 + m }

/**
 * When is the next Sunday service, seen from Austin? Pure: pass the reader's `now` and the Sundays
 * (YYYY-MM-DD) that are called off. Dates are at midnight UTC: format them with timeZone 'UTC'.
 */
export function nextService(now: Date, sundaysOff: readonly string[]): NextService {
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

  const date = dateIn(days)
  const off = days > first ? { off: { date: dateIn(first), today: first === 0 } } : {}
  if (days === 0) return { state: clock < minutes(site.service.start24h) ? 'today' : 'live', date }
  return days === 1 ? { state: 'tomorrow', date } : { state: 'days', days, date, ...off }
}
