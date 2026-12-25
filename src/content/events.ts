/**
 * The church calendar: every service and event shown on the Calendar chapter, from data/events.json.
 *
 * - `id` is permanent: it becomes the file name /calendar/<id>.ics and the event's UID.
 *   Never rename an id once it is published (subscribers would see a duplicate).
 * - `date` is the first occurrence (YYYY-MM-DD); `start`/`end` are 24-hour times (HH:MM),
 *   Central Time (America/Chicago).
 * - Repeating events: `repeat: { freq: 'weekly' }`, or
 *   `repeat: { freq: 'monthly', weekday: 5, nth: 1 }` (= first Friday; weekday 0 = Sunday,
 *   nth -1 = last). Use `until` to stop, `exceptions` for single dates that are called
 *   off. They stay on the page, crossed out, so that nobody comes for nothing.
 * - `cancelled: true` = the whole event is called off; it stays on the page in the same way.
 * - `online: true` = also on Facebook Live: the calendar files and the data for search engines name our page there.
 * - `draft: true` = not confirmed yet: shown on the Calendar page, but not sent to subscribers (the
 *   .ics files) or search engines (the page's structured data). What is still open, and the question
 *   to ask, is in data/to-confirm.json.
 *
 * RELATIVE imports only: vite.config.ts imports this file, where the `@/` alias does not exist.
 */
import type { ChurchEvent } from '../lib/calendar'
import data from './data/events.json'
import { fill } from './fill'
import { fullAddress, site } from './site'

/** An event as staff write it: `online` = also on Facebook Live, which gives it the link to our page there. */
type EventWords = Omit<ChurchEvent, 'url'> & { online?: boolean }
const words = fill<{ sunday: Pick<ChurchEvent, 'title' | 'description' | 'exceptions'>; events: EventWords[] }>(data)
const { url } = site.service.online

export const events: ChurchEvent[] = [
  {
    ...words.sunday,
    // The one event that is made of the church facts. Its first date is fixed: subscribers have it.
    id: 'sunday-worship',
    date: '2026-12-06',
    start: site.service.start24h,
    end: site.service.end24h,
    location: fullAddress,
    url,
    category: 'worship',
    repeat: { freq: 'weekly' },
  },
  ...words.events.map(({ online, ...event }) => (online ? { ...event, url } : event)),
]
