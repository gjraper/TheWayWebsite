import data from '../data/calendar.json'
import { fill } from '../fill'

const words = fill<{ intro: string; empty: string; subscribeHeading: string; subscribeText: string }>(data)

/**
 * Calendar. The sentences are in data/calendar.json, the events in data/events.json; labels and
 * small interface words are here.
 */
export const calendarPage = {
  intro: words.intro,

  month: {
    /** aria-labels for the month buttons. */
    prevLabel: 'Previous month',
    nextLabel: 'Next month',
    todayLabel: 'Today',
    /** Shown under the grid: why some days are red. */
    legend: 'Sundays and special days are printed in red.',
  },

  /** Sunday first, as in the grid. */
  weekdays: {
    short: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    long: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  },

  /** Labels for ChurchEvent['category']. */
  categories: {
    worship: 'Worship',
    study: 'Bible Study',
    prayer: 'Prayer',
    community: 'Community',
    special: 'Special Service',
  },

  upcoming: {
    heading: 'Upcoming',
    empty: words.empty,
    allDayLabel: 'All day',
    addLabel: 'Add to calendar',
    /** What that link saves of an event that repeats: all of it (read aloud after the name). `day` is a weekday. */
    series: { weekly: (day: string) => `every ${day}`, monthly: () => 'every month' },
    /** Shown instead of "Add to calendar" on events marked draft (not yet confirmed). */
    draftLabel: 'To be confirmed',
  },

  subscribe: {
    heading: words.subscribeHeading,
    text: words.subscribeText,
    /** webcal:// link — opens the calendar app directly (offered on the client only). */
    webcalLabel: 'Subscribe in your calendar app',
    /** https link to /calendar/all.ics. */
    fileLabel: 'Copy or download the calendar link (.ics)',
  },

  timezoneNote: 'All times are Central Time (Austin, Texas).',
} as const
