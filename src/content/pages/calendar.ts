import { site } from '../site'

/**
 * Calendar — chapter IV. Words only; the events themselves live in src/content/events.ts.
 */
export const calendarPage = {
  intro:
    'Sunday worship is the heart of our week, and there is more to share in between. Here is what is coming up at The Way. Everyone is welcome at every gathering.',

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
    empty: `Nothing else is on the calendar just yet. We gather ${site.service.timeLabel}, and we would love to see you there.`,
    allDayLabel: 'All day',
    addLabel: 'Add to calendar',
    /** Shown instead of "Add to calendar" on events marked draft (not yet confirmed). */
    draftLabel: 'To be confirmed',
  },

  subscribe: {
    heading: 'Subscribe to the calendar',
    text: 'Subscribe once and every service and event will appear in your phone or computer calendar, and stay up to date when anything changes.',
    /** webcal:// link — opens the calendar app directly (offered on the client only). */
    webcalLabel: 'Subscribe in your calendar app',
    /** https link to /calendar/all.ics. */
    fileLabel: 'Copy or download the calendar link (.ics)',
  },

  timezoneNote: 'All times are Central Time (Austin, Texas).',
} as const
