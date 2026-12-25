/**
 * Church facts: the single source of truth for names, times, places and links.
 * The ones that can change (service time, address, Facebook) are in data/church.json; every phrase
 * about the time is worked out from its start and end (lib/serviceWords.ts), so nothing here has
 * to be kept in step by hand. RELATIVE imports only: vite.config.ts reads this file.
 */
import { serviceWords } from '../lib/serviceWords'
import church from './data/church.json'

const { start, end } = church.service
const words = serviceWords(start, end)

export const site = {
  /**
   * The website's own address, no slash at the end: search engines, shared links and calendar files need it in full.
   * This is the free one from Vercel. VITE_SITE_URL takes its place once the church has a domain (docs/DOMAIN.md).
   */
  url: 'https://thewaypraise.vercel.app',
  name: 'The Way Praise and Worship',
  shortName: 'The Way',
  /** What people call us as well: the name in our address, and the one on Facebook. Only search engines read this. Never "The Way" alone: in Austin that is another church too. */
  otherNames: ['The Way Praise', 'The Way Praise ATX'],
  /** Stands after the name in the browser tab of Home and in search results: what people look for, and where. */
  kind: `Church in North ${church.address.city}, ${church.address.region}`,
  /** Not shown at the moment. */
  tagline: 'A community of faith in Austin, Texas',
  description:
    `Welcome to The Way Praise and Worship. Join us for worship every Sunday at ${words.timeShort} — in person in Austin, TX or online on Facebook Live.`,
  address: church.address,
  service: {
    /** Fixed: many sentences on the site say "Sunday". */
    day: 'Sunday',
    ...words,
    /** 24-hour times, Central Time: the calendar and "next service" reckon with these. */
    start24h: start,
    end24h: end,
    online: {
      platform: 'Facebook Live',
      url: church.links.facebook,
    },
  },
  social: church.links,
  /** "Add Sunday worship to your calendar" file, generated at build time from events.ts. */
  calendarFile: '/calendar/sunday-worship.ics',
  copyrightHolder: 'The Way Praise and Worship',
}

export const fullAddress = `${site.address.street}, ${site.address.city}, ${site.address.region} ${site.address.postalCode}`
