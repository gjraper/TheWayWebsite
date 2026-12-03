/**
 * Church facts — the single source of truth for names, times, places and links.
 * Non-technical edits happen here (see docs/CONTENT.md).
 */
export const site = {
  /**
   * Production origin (no trailing slash) for canonical + social-share URLs.
   * Leave empty until the domain is confirmed; VITE_SITE_URL overrides it.
   */
  url: '',
  name: 'The Way Praise and Worship',
  shortName: 'The Way',
  tagline: 'A community of faith in Austin, Texas',
  description:
    'Welcome to The Way Praise and Worship. Join us for worship every Sunday at 9am — in person in Austin, TX or online on Facebook Live.',
  address: {
    street: '11010 Georgian Dr',
    city: 'Austin',
    region: 'TX',
    postalCode: '78753',
    mapsUrl: 'https://maps.app.goo.gl/FmkVEZk5YENj8SJJ7',
  },
  service: {
    day: 'Sunday',
    time: '9:00 AM',
    /** Short human phrase used in running text. */
    timeLabel: 'Sundays at 9am',
    /** Written-out form used on the title page. */
    timeWords: 'Sundays · nine o’clock in the morning',
    /** Small label above the service cards. */
    shortLabel: 'Sundays · 9am',
    /**
     * Service start/end in 24-hour time (9:00–10:30, confirmed), used by the calendar.
     * The "add to calendar" file is generated from src/content/events.ts (`sunday-worship`),
     * which reads these two values — keep them, durationMinutes and the words above in sync.
     */
    start24h: '09:00',
    end24h: '10:30',
    /** Service length in minutes (9:00–10:30, confirmed). */
    durationMinutes: 90,
    online: {
      platform: 'Facebook Live',
      url: 'https://www.facebook.com/thewaypraise/',
    },
  },
  social: {
    facebook: 'https://www.facebook.com/thewaypraise/',
    /** All past livestreams and videos (Watch & Listen page). */
    facebookVideos: 'https://www.facebook.com/thewaypraise/videos',
  },
  /** "Add Sunday worship to your calendar" file — generated at build time from events.ts. */
  calendarFile: '/calendar/sunday-worship.ics',
  copyrightHolder: 'The Way Praise and Worship',
} as const

export const fullAddress = `${site.address.street}, ${site.address.city}, ${site.address.region} ${site.address.postalCode}`
