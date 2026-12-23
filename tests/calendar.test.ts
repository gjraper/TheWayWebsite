import { describe, expect, it } from 'vitest'
import {
  addDays,
  addMonths,
  calendarFiles,
  chicagoDateTime,
  FEED_PATH,
  icsPath,
  escapeText,
  foldLine,
  formatDate,
  formatDayLabel,
  formatMonth,
  formatTime,
  formatTimeRange,
  monthGrid,
  nthWeekdayOfMonth,
  occurrences,
  publishedEvents,
  specialServicesFrom,
  toICS,
  todayIn,
  upcoming,
  weekdayNames,
  weekdayOf,
  type ChurchEvent,
} from '../src/lib/calendar'
import * as datesLib from '../src/lib/dates'
import * as calendar from '../src/lib/calendar'
import { events } from '../src/content/events'
import { specialServices } from '../src/content/specialServices'

const sunday: ChurchEvent = {
  id: 'sunday-worship',
  title: 'Sunday Worship',
  date: '2026-12-06',
  start: '09:00',
  end: '10:30',
  location: '11010 Georgian Dr, Austin, TX 78753',
  category: 'worship',
  repeat: { freq: 'weekly' },
}
const firstFriday: ChurchEvent = {
  id: 'prayer-night',
  title: 'Prayer Night',
  date: '2027-01-01',
  start: '19:00',
  end: '20:30',
  repeat: { freq: 'monthly', weekday: 5, nth: 1 },
}
const lastFriday: ChurchEvent = {
  id: 'community-meal',
  title: 'Community Meal',
  date: '2026-12-01',
  start: '18:00',
  repeat: { freq: 'monthly', weekday: 5, nth: -1 },
}
const christmasEve: ChurchEvent = {
  id: 'christmas-eve',
  title: 'Christmas Eve Service',
  date: '2026-12-24',
  start: '18:00',
  end: '19:00',
  category: 'special',
}
const allDay: ChurchEvent = { id: 'retreat', title: 'Retreat', date: '2027-03-13', allDay: true }

const dates = (occ: { date: string }[]) => occ.map(o => o.date)

describe('date arithmetic (timezone-independent)', () => {
  it('weekday, addDays, addMonths', () => {
    expect(weekdayOf('2026-12-06')).toBe(0)
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29')
    expect(addMonths(2026, 12, 1)).toEqual({ year: 2027, month: 1 })
    expect(addMonths(2027, 1, -1)).toEqual({ year: 2026, month: 12 })
    expect(addMonths(2027, 1, -13)).toEqual({ year: 2025, month: 12 })
  })

  it('nth weekday of month, including last and missing 5th', () => {
    expect(nthWeekdayOfMonth(2027, 1, 5, 1)).toBe('2027-01-01')
    expect(nthWeekdayOfMonth(2026, 12, 5, -1)).toBe('2026-12-25')
    expect(nthWeekdayOfMonth(2027, 2, 0, 5)).toBeNull()
    expect(nthWeekdayOfMonth(2026, 11, 0, 5)).toBe('2026-11-29')
  })

  it('todayIn uses the church timezone', () => {
    // 03:00 UTC on Dec 3 is still Dec 2 in Austin.
    expect(todayIn('America/Chicago', new Date('2026-12-03T03:00:00Z'))).toBe('2026-12-02')
  })

  it('rejects malformed dates', () => {
    expect(() => occurrences([], '2026-13-01', '2026-12-31')).toThrow()
  })
})

describe('occurrences', () => {
  it('expands weekly on the weekday of the first date, not before it', () => {
    expect(dates(occurrences([sunday], '2026-11-01', '2026-12-31'))).toEqual([
      '2026-12-06',
      '2026-12-13',
      '2026-12-20',
      '2026-12-27',
    ])
  })

  it('range is inclusive at both ends', () => {
    expect(dates(occurrences([sunday], '2026-12-13', '2026-12-20'))).toEqual(['2026-12-13', '2026-12-20'])
  })

  it('expands monthly nth weekday', () => {
    expect(dates(occurrences([firstFriday], '2026-12-01', '2027-04-30'))).toEqual([
      '2027-01-01',
      '2027-02-05',
      '2027-03-05',
      '2027-04-02',
    ])
  })

  it('expands monthly last weekday (-1)', () => {
    expect(dates(occurrences([lastFriday], '2026-12-01', '2027-03-31'))).toEqual([
      '2026-12-25',
      '2027-01-29',
      '2027-02-26',
      '2027-03-26',
    ])
  })

  it('honours until (inclusive)', () => {
    expect(dates(occurrences([{ ...sunday, until: '2026-12-20' }], '2026-12-01', '2027-02-01'))).toEqual(['2026-12-06', '2026-12-13', '2026-12-20'])
  })

  const called = (events: ChurchEvent[]) => occurrences(events, '2026-12-14', '2026-12-31').map(o => `${o.date}${o.cancelled ? ' off' : ''}`)
  it('keeps a called-off date in its place, and says that it is off', () => {
    expect(called([{ ...sunday, exceptions: ['2026-12-20'] }])).toEqual(['2026-12-20 off', '2026-12-27'])
    expect(called([{ ...christmasEve, cancelled: true }])).toEqual(['2026-12-24 off'])
    expect(called([{ ...sunday, cancelled: true }])).toEqual(['2026-12-20 off', '2026-12-27 off'])
  })
  it('a called-off date on which nothing would have been is nothing', () => {
    expect(called([{ ...sunday, until: '2026-12-20', exceptions: ['2026-12-22', '2026-12-27'] }])).toEqual(['2026-12-20'])
    expect(called([{ ...christmasEve, exceptions: ['2026-12-24'] }])).toEqual(['2026-12-24']) // only `cancelled` calls off a single event
    expect(called([{ ...christmasEve, cancelled: false }])).toEqual(['2026-12-24'])
  })

  it('one-off events appear only on their date', () => {
    expect(dates(occurrences([christmasEve], '2026-12-01', '2026-12-31'))).toEqual(['2026-12-24'])
    expect(occurrences([christmasEve], '2026-12-25', '2026-12-31')).toEqual([])
  })

  it('sorts by date, then start time (all-day first)', () => {
    const early: ChurchEvent = { id: 'early', title: 'Z early', date: '2026-12-24', start: '07:00' }
    const day: ChurchEvent = { id: 'day', title: 'All day', date: '2026-12-24', allDay: true }
    const occ = occurrences([christmasEve, sunday, early, day], '2026-12-20', '2026-12-24')
    expect(occ.map(o => `${o.date} ${o.event.id}`)).toEqual([
      '2026-12-20 sunday-worship',
      '2026-12-24 day',
      '2026-12-24 early',
      '2026-12-24 christmas-eve',
    ])
  })

  it('upcoming returns the next N', () => {
    expect(dates(upcoming([sunday, christmasEve], '2026-12-14', 3))).toEqual(['2026-12-20', '2026-12-24', '2026-12-27'])
  })
})

describe('monthGrid', () => {
  it('builds Sunday-first weeks of 7 days covering the month', () => {
    const grid = monthGrid(2026, 12) // Dec 1 2026 is a Tuesday
    expect(grid).toHaveLength(5)
    for (const week of grid) {
      expect(week).toHaveLength(7)
      expect(week.map(d => d.weekday)).toEqual([0, 1, 2, 3, 4, 5, 6])
      for (const d of week) expect(weekdayOf(d.date)).toBe(d.weekday)
    }
    expect(grid[0]![0]).toEqual({ date: '2026-11-29', day: 29, weekday: 0, inMonth: false })
    expect(grid[0]![2]).toEqual({ date: '2026-12-01', day: 1, weekday: 2, inMonth: true })
    expect(grid.at(-1)!.at(-1)).toEqual({ date: '2027-01-02', day: 2, weekday: 6, inMonth: false })
    expect(grid.flat().filter(d => d.inMonth)).toHaveLength(31)
  })

  it('handles 4- and 6-week months', () => {
    expect(monthGrid(2026, 2)).toHaveLength(4) // Feb 2026 starts on Sunday, 28 days
    expect(monthGrid(2026, 8)).toHaveLength(6) // Aug 2026 starts on Saturday
  })

  it('pads to a fixed number of weeks with days of the next month', () => {
    const feb = monthGrid(2026, 2, 6)
    expect(feb).toHaveLength(6)
    expect(feb.flat().filter(d => d.inMonth)).toHaveLength(28)
    expect(feb.at(-1)!.at(-1)).toEqual({ date: '2026-03-14', day: 14, weekday: 6, inMonth: false })
    expect(monthGrid(2026, 12, 6)).toHaveLength(6)
    expect(monthGrid(2026, 8, 6)).toEqual(monthGrid(2026, 8))
  })
})

describe('formatting', () => {
  it('formats times', () => {
    expect(formatTime('09:00')).toBe('9:00 am')
    expect(formatTime('12:00')).toBe('12:00 pm')
    expect(formatTime('00:15')).toBe('12:15 am')
    expect(formatTime('19:30')).toBe('7:30 pm')
    expect(formatTimeRange(sunday)).toBe('9:00 – 10:30 am')
    expect(formatTimeRange({ start: '11:00', end: '12:30' })).toBe('11:00 am – 12:30 pm')
    expect(formatTimeRange({ start: '18:00' })).toBe('6:00 pm')
    expect(formatTimeRange(allDay)).toBe('')
  })

  it('formats dates independent of the local timezone', () => {
    expect(formatDate('2026-12-06')).toBe('Sunday, December 6, 2026')
    expect(formatMonth(2026, 12)).toBe('December 2026')
    expect(weekdayNames('short')).toEqual(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'])
  })

  it('formats day labels with and without the year', () => {
    expect(formatDayLabel('2026-12-06')).toBe('Sunday, December 6')
    expect(formatDayLabel('2027-01-03', true)).toBe('Sunday, January 3, 2027')
  })

  it('reuses cached formatters without mixing up their options', () => {
    expect(formatDate('2026-12-06', { month: 'long' })).toBe('December')
    expect(formatDate('2026-12-06', { year: 'numeric' })).toBe('2026')
    expect(formatDate('2026-12-06', { month: 'long' })).toBe('December')
    expect(formatDate('2026-12-06', { month: 'long' }, 'fr-FR')).toBe('décembre')
  })
})

describe('lib/dates (the small date basics shared outside the Calendar)', () => {
  it('is re-exported unchanged by lib/calendar', () => {
    for (const name of ['parseDate', 'makeDate', 'daysInMonth', 'formatDate'] as const) {
      expect(calendar[name]).toBe(datesLib[name])
    }
  })

  it('parses, builds and validates dates', () => {
    expect(datesLib.parseDate('2028-02-29')).toEqual({ year: 2028, month: 2, day: 29 })
    expect(() => datesLib.parseDate('2027-02-29')).toThrow()
    expect(() => datesLib.parseDate('2026-1-01')).toThrow()
    expect(datesLib.makeDate(2026, 13, 1)).toBe('2027-01-01')
    expect(datesLib.daysInMonth(2026, 2)).toBe(28)
  })
})

describe('chicagoDateTime / icsPath', () => {
  it('adds the Central Time offset for the day (CST/CDT)', () => {
    expect(chicagoDateTime('2026-12-06', '09:00')).toBe('2026-12-06T09:00:00-06:00')
    expect(chicagoDateTime('2026-07-05', '09:00')).toBe('2026-07-05T09:00:00-05:00')
    expect(chicagoDateTime('2027-03-14', '09:00')).toBe('2027-03-14T09:00:00-05:00') // DST starts
    expect(chicagoDateTime('2026-11-01', '09:00')).toBe('2026-11-01T09:00:00-06:00') // DST ends
    expect(() => chicagoDateTime('2026-12-06', '9am')).toThrow()
  })

  it('builds the paths of the generated calendar files', () => {
    expect(icsPath('sunday-worship')).toBe('/calendar/sunday-worship.ics')
    expect(FEED_PATH).toBe('/calendar/all.ics')
  })
})

describe('toICS', () => {
  const ics = toICS([sunday, firstFriday, lastFriday, christmasEve, allDay], {
    calName: 'The Way Praise and Worship',
    dtstamp: '2026-12-02',
    refresh: 'PT12H',
  })
  const lines = ics.split('\r\n')

  it('uses CRLF everywhere and ends with CRLF', () => {
    expect(ics.endsWith('\r\n')).toBe(true)
    expect(ics.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/)
    expect(lines[0]).toBe('BEGIN:VCALENDAR')
    expect(lines.at(-2)).toBe('END:VCALENDAR')
  })

  it('every physical line is at most 75 octets', () => {
    const long: ChurchEvent = {
      id: 'long',
      title: 'Worship — ' + 'é✝😀'.repeat(40),
      date: '2027-01-01',
      description: 'x'.repeat(300),
    }
    const out = toICS([long], { dtstamp: '2026-12-02' })
    const enc = new TextEncoder()
    for (const l of [...lines, ...out.split('\r\n')]) expect(enc.encode(l).length).toBeLessThanOrEqual(75)
    // Unfolding restores the original text, and no character was split.
    const unfolded = out.replace(/\r\n /g, '')
    expect(unfolded).toContain(`SUMMARY:${long.title}`)
    expect(unfolded).not.toContain('�')
  })

  it('foldLine never splits multibyte characters', () => {
    const folded = foldLine('DESCRIPTION:' + '😀'.repeat(50))
    for (const part of folded.split('\r\n')) expect(part).not.toMatch(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])/)
  })

  it('escapes text values', () => {
    expect(escapeText('a, b; c\\d\ne')).toBe('a\\, b\\; c\\\\d\\ne')
    expect(ics).toContain('LOCATION:11010 Georgian Dr\\, Austin\\, TX 78753')
  })

  it('includes the calendar name and America/Chicago VTIMEZONE', () => {
    expect(lines).toContain('X-WR-CALNAME:The Way Praise and Worship')
    expect(lines).toContain('REFRESH-INTERVAL;VALUE=DURATION:PT12H')
    expect(lines).toContain('BEGIN:VTIMEZONE')
    expect(lines).toContain('TZID:America/Chicago')
    expect(lines).toContain('RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU')
    expect(lines).toContain('RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU')
  })

  it('writes timed events with TZID and stable UIDs/DTSTAMP', () => {
    expect(lines).toContain('UID:sunday-worship@thewaypraise')
    expect(lines).toContain('DTSTAMP:20261202T000000Z')
    expect(lines).toContain('DTSTART;TZID=America/Chicago:20261206T090000')
    expect(lines).toContain('DTEND;TZID=America/Chicago:20261206T103000')
    expect(lines).toContain('CATEGORIES:WORSHIP')
  })

  it('writes RRULEs for weekly, monthly nth and last', () => {
    expect(lines).toContain('RRULE:FREQ=WEEKLY;BYDAY=SU')
    expect(lines).toContain('RRULE:FREQ=MONTHLY;BYDAY=1FR')
    expect(lines).toContain('RRULE:FREQ=MONTHLY;BYDAY=-1FR')
  })

  it('aligns DTSTART of a monthly series to its first instance', () => {
    // lastFriday.date is 2026-12-01 (a Tuesday); the first last-Friday is Christmas Day.
    expect(lines).toContain('DTSTART;TZID=America/Chicago:20261225T180000')
  })

  it('writes all-day events as VALUE=DATE with DTEND the next day', () => {
    expect(lines).toContain('DTSTART;VALUE=DATE:20270313')
    expect(lines).toContain('DTEND;VALUE=DATE:20270314')
  })

  it('writes UNTIL in UTC and EXDATE with TZID', () => {
    const out = toICS([{ ...sunday, until: '2027-01-31', exceptions: ['2026-12-27'] }], { dtstamp: '2026-12-02' })
    expect(out).toContain('RRULE:FREQ=WEEKLY;BYDAY=SU;UNTIL=20270201T055959Z\r\n') // CST: 23:59:59 −6h
    expect(out).toContain('EXDATE;TZID=America/Chicago:20261227T090000\r\n')
    const summer = toICS([{ ...sunday, until: '2027-07-04' }], { dtstamp: '2026-12-02' })
    expect(summer).toContain('UNTIL=20270705T045959Z') // CDT: −5h
    const day = toICS([{ ...allDay, repeat: { freq: 'weekly' }, until: '2027-04-10', exceptions: ['2027-03-20'] }])
    expect(day).toContain('RRULE:FREQ=WEEKLY;BYDAY=SA;UNTIL=20270410\r\n')
    expect(day).toContain('EXDATE;VALUE=DATE:20270320\r\n')
  })

  it('writes a cancelled event as a newer version of the same event, and says it in the name', () => {
    const plain = toICS([christmasEve], { dtstamp: '2026-12-02', cancelledLabel: 'Cancelled' }).split('\r\n')
    const off = toICS([{ ...christmasEve, cancelled: true }], { dtstamp: '2026-12-02', cancelledLabel: 'Cancelled' }).split('\r\n')
    expect(off.filter(l => !plain.includes(l))).toEqual(['SEQUENCE:1', 'STATUS:CANCELLED', 'SUMMARY:Cancelled: Christmas Eve Service'])
    expect(plain.filter(l => !off.includes(l))).toEqual(['SUMMARY:Christmas Eve Service'])
  })

  it('a series whose first date is called off still starts there (EXDATE takes it out)', () => {
    const out = toICS([{ ...firstFriday, exceptions: ['2027-01-01'] }], { dtstamp: '2026-12-02' })
    expect(out).toContain('DTSTART;TZID=America/Chicago:20270101T190000\r\n')
    expect(out).toContain('EXDATE;TZID=America/Chicago:20270101T190000\r\n')
    expect(out).not.toMatch(/STATUS|SEQUENCE/)
  })

  it('is deterministic for a given dtstamp', () => {
    expect(toICS([sunday], { dtstamp: '2026-12-02' })).toBe(toICS([sunday], { dtstamp: '2026-12-02' }))
  })

  it('writes the event url as a URL property, only when given', () => {
    const withUrl = toICS([{ ...sunday, url: 'https://www.facebook.com/thewaypraise/' }], { dtstamp: '2026-12-02' })
    expect(withUrl).toContain('\r\nURL:https://www.facebook.com/thewaypraise/\r\n')
    expect(toICS([sunday], { dtstamp: '2026-12-02' })).not.toMatch(/\r\nURL:/)
    // The page's address is for events without one of their own: iCalendar allows a single URL.
    const url = 'https://www.example.org/calendar'
    expect(toICS([sunday], { dtstamp: '2026-12-02', url })).toContain(`\r\nURL:${url}\r\n`)
    expect(toICS([{ ...sunday, url: 'https://www.facebook.com/thewaypraise/' }], { dtstamp: '2026-12-02', url }).match(/\r\nURL:/g)).toHaveLength(1)
  })

  it('rejects unsafe ids', () => {
    expect(() => toICS([{ ...sunday, id: '../evil' }])).toThrow()
  })
})

describe('calendarFiles', () => {
  it('emits all.ics plus one file per event', () => {
    const files = calendarFiles([sunday, christmasEve], { feedName: 'The Way', dtstamp: '2026-12-02', refresh: 'PT12H' })
    expect(Object.keys(files).sort()).toEqual(['all.ics', 'christmas-eve.ics', 'sunday-worship.ics'])
    expect(files['all.ics']).toContain('X-WR-CALNAME:The Way')
    expect(files['sunday-worship.ics']).not.toContain('X-WR-CALNAME')
    expect(files['sunday-worship.ics']).not.toContain('christmas-eve@')
    expect(files['all.ics']!.match(/BEGIN:VEVENT/g)).toHaveLength(2)
  })

  it('rejects duplicate ids', () => {
    expect(() => calendarFiles([sunday, sunday])).toThrow(/duplicate/)
  })

  it('leaves draft events out: no file of their own and not in the feed', () => {
    const draft: ChurchEvent = { ...christmasEve, draft: true }
    const files = calendarFiles([sunday, draft], { feedName: 'The Way', dtstamp: '2026-12-02' })
    expect(Object.keys(files).sort()).toEqual(['all.ics', 'sunday-worship.ics'])
    expect(files['all.ics']).not.toContain('christmas-eve@')
    expect(files['all.ics']!.match(/BEGIN:VEVENT/g)).toHaveLength(1)
  })
})

describe('draft events', () => {
  it('publishedEvents keeps only confirmed events, in order', () => {
    const draft: ChurchEvent = { ...christmasEve, draft: true }
    expect(publishedEvents([sunday, draft, allDay])).toEqual([sunday, allDay])
  })

  it('drafts still expand into occurrences (they are shown on the page)', () => {
    const draft: ChurchEvent = { ...christmasEve, draft: true }
    expect(dates(occurrences([draft], '2026-12-01', '2026-12-31'))).toEqual(['2026-12-24'])
  })
})

describe('specialServicesFrom (what "Next service" may name beside the Sundays)', () => {
  const from = (events: ChurchEvent[], day = '2026-12-23') => specialServicesFrom(events, day).map(s => s.title)
  it('keeps the services on a single day from a day on: when, and what they are called', () => {
    const { date, start, end, title } = christmasEve
    expect(specialServicesFrom([sunday, christmasEve, allDay], '2026-12-23')).toEqual([{ date, start, end, title }])
    expect(from([christmasEve, { ...christmasEve, title: 'Evening Worship', category: 'worship', end: undefined }], date)).toEqual([title, 'Evening Worship'])
  })
  it.each<[string, Partial<ChurchEvent>]>([
    ['not certain', { draft: true }],
    ['called off', { cancelled: true }],
    ['a series', { repeat: { freq: 'weekly' } }],
    ['over', { date: '2026-12-22' }],
    ['without a time', { start: undefined, end: undefined }],
    ['all day', { allDay: true }],
    ['a study', { category: 'study' }],
    ['prayer', { category: 'prayer' }],
    ['a meal', { category: 'community' }],
    ['of no kind', { category: undefined }],
  ])('leaves out what is %s', (_name, more) => expect(from([{ ...christmasEve, ...more }])).toEqual([]))
  it('reaches the site through the build', () => {
    expect(specialServices).toEqual(specialServicesFrom(events, __BUILD_DATE__))
  })
})
