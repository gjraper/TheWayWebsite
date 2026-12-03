/**
 * The church calendar — every service and event shown on the Calendar chapter.
 *
 * - `id` is permanent: it becomes the file name /calendar/<id>.ics and the event's UID.
 *   Never rename an id once it is published (subscribers would see a duplicate).
 * - `date` is the first occurrence (YYYY-MM-DD); `start`/`end` are 24-hour times (HH:MM),
 *   Central Time (America/Chicago).
 * - Repeating events: `repeat: { freq: 'weekly' }`, or
 *   `repeat: { freq: 'monthly', weekday: 5, nth: 1 }` (= first Friday; weekday 0 = Sunday,
 *   nth -1 = last). Use `until` to stop, `exceptions` to skip single dates.
 *
 * Only `sunday-worship` is confirmed. Everything marked TODO(content) is a pencilled-in
 * placeholder for Greg / the pastor to replace or delete.
 *
 * Set `draft: true` for anything not yet confirmed; remove it once Greg confirms — draft
 * events show on the Calendar page but are not sent to subscribers (the .ics files) or
 * search engines (the page's structured data).
 *
 * RELATIVE imports only: vite.config.ts imports this file, where the `@/` alias does not exist.
 */
import type { ChurchEvent } from '../lib/calendar'
import { fullAddress, site } from './site'

export const events: ChurchEvent[] = [
  {
    id: 'sunday-worship',
    title: 'Sunday Worship',
    date: '2026-12-06',
    // Day and time come from site.service (Sundays 9:00–10:30, confirmed).
    start: site.service.start24h,
    end: site.service.end24h,
    location: fullAddress,
    // TODO(content): confirm the one-line summary of the service (worship, message, prayer).
    description: `Worship, a message and prayer. All are welcome. Join us in person or on ${site.service.online.platform}.`,
    url: site.service.online.url,
    category: 'worship',
    repeat: { freq: 'weekly' },
  },

  // TODO(content): placeholder — confirm whether there is a midweek Bible study, its day (Wednesday?), time (7–8pm?) and place, or delete this entry.
  {
    id: 'midweek-bible-study',
    draft: true,
    title: 'Midweek Bible Study',
    date: '2026-12-09',
    start: '19:00',
    end: '20:00',
    // TODO(content): confirm location.
    location: fullAddress,
    description: 'An hour in the middle of the week to open the Bible together, ask questions and pray. Bring a Bible if you have one, or borrow one of ours.',
    category: 'study',
    repeat: { freq: 'weekly' },
  },

  // TODO(content): placeholder — confirm the monthly prayer night (first Friday? 7–8:30pm?) or delete this entry.
  {
    id: 'prayer-night',
    draft: true,
    title: 'Prayer Night',
    date: '2026-12-04',
    start: '19:00',
    end: '20:30',
    // TODO(content): confirm location.
    location: fullAddress,
    description: 'An evening of worship and prayer for our church, our city and one another. Come for all of it or part of it.',
    category: 'prayer',
    repeat: { freq: 'monthly', weekday: 5, nth: 1 },
  },

  // TODO(content): placeholder — confirm the community meal (third Saturday? noon–2pm? potluck?) or delete this entry.
  {
    id: 'community-meal',
    draft: true,
    title: 'Community Meal',
    date: '2026-12-19',
    start: '12:00',
    end: '14:00',
    // TODO(content): confirm location.
    location: fullAddress,
    description: 'A shared meal for members, neighbours and friends. Bring a dish if you can, or just bring yourself.',
    category: 'community',
    repeat: { freq: 'monthly', weekday: 6, nth: 3 },
  },

  // TODO(content): placeholder — confirm there is a Christmas Eve service and its time (6–7pm?), or delete this entry.
  {
    id: 'christmas-eve-2026',
    draft: true,
    title: 'Christmas Eve Service',
    date: '2026-12-24',
    start: '18:00',
    end: '19:00',
    location: fullAddress,
    description: 'Carols, candlelight and the Christmas story. A warm welcome to family and friends.',
    category: 'special',
  },

  // TODO(content): placeholder — confirm there is a Watch Night service and its start time (10pm?), or delete this entry.
  {
    id: 'watch-night-2026',
    draft: true,
    title: 'Watch Night Service',
    date: '2026-12-31',
    start: '22:00',
    // No end time: the service runs past midnight into the New Year.
    location: fullAddress,
    description: 'We see out the old year and welcome the new one in worship and prayer, together.',
    category: 'special',
  },
]
