// Relative import: vite.config.ts reads this file (the blog's renderer needs `newTab`).
import { site } from './site'

/** Small interface words: navigation, footer, buttons that appear on every page. */
export const ui = {
  skip: 'Skip to content',
  nav: {
    label: 'Main',
    home: 'The Way, home',
    menu: 'Menu',
    close: 'Close',
    menuTitle: 'Contents',
    welcome: 'Welcome',
    hint: 'Use the ← and → keys, or swipe, to move between chapters.',
  },
  /** Read out after links that leave the site. */
  newTab: '(opens in a new tab)',
  next: 'Next',
  directions: 'Get directions',
  watchLive: 'Watch on Facebook',
  planVisit: 'Plan your visit',
  addToCalendar: 'Add to your calendar',
  motion: { label: 'Motion', on: 'On', off: 'Off' },
  /** Beside a date on the calendar that was called off; the name of the event is crossed out. */
  cancelled: 'Cancelled',
  /** "Next service" line on Home and in the footer. {n} is a number, {date} a day such as “December 27”. */
  service: {
    label: 'Next service',
    live: 'We are gathering right now. Come and join us.',
    today: site.service.today,
    tomorrow: `Tomorrow at ${site.service.timeShort}`,
    inDays: 'In {n} days',
    /** When it is a special service: two halves, and only between them may the line break. {time} is an hour such as “5pm”, {title} its name on the calendar. */
    special: {
      today: ['Today at {time}:', '{title}'],
      tomorrow: ['Tomorrow at {time}:', '{title}'],
      days: ['In {n} days:', '{title}, {time}'],
    },
    /** Said as well when the Sunday that would have been next is called off. */
    off: 'No service this Sunday, {date}.',
    offToday: 'No service today, {date}.',
  },
  footer: { visit: 'Find us', chapters: 'Chapters', online: 'Online' },
  notFound: {
    metaTitle: 'Page not found',
    metaDescription: 'This page could not be found.',
    title: 'This way leads nowhere',
    text: 'The page you were looking for has moved, or was never here.',
    cta: 'Go to the home page',
  },
} as const
