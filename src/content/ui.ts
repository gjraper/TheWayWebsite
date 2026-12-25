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
    /** Read out only: the list of pages on Home. The one in the footer is called “Chapters”, and two of one name could not be told apart. */
    others: 'Other pages',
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
  /**
   * The short note at the foot of every page. Every sentence was measured (docs/ARCHITECTURE.md §5, "What a visitor's browser keeps").
   * Before adding anything that counts visitors, sets a cookie or comes from another company: correct this first.
   */
  privacy: {
    label: 'Privacy and cookies',
    text: [
      'This website uses no cookies, shows no ads and does not track you.',
      'Your browser remembers two small things for this website, only on your own device. If you turn Motion on or off, it keeps your choice until your browsing data is cleared. And it keeps your place on each page you open until you close the tab, so that the Back button takes you there again.',
      'Our pages are sent to you by a web host, Vercel. Like every web host, it sees the internet address of your device and which pages it asks for.',
      'Posts from our Facebook page are loaded only when you press the button for them. Facebook then sees that address too, and that you are on our website. It may set cookies, and use what it sees for ads.',
    ],
    link: { label: 'How Facebook uses cookies', href: 'https://www.facebook.com/privacy/policies/cookies/' },
  },
  notFound: {
    metaTitle: 'Page not found',
    metaDescription: 'This page could not be found.',
    title: 'This way leads nowhere',
    text: 'The page you were looking for has moved, or was never here.',
    cta: 'Go to the home page',
  },
} as const
