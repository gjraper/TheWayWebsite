import data from '../data/watch.json'
import { fill } from '../fill'
import { site } from '../site'
import { home } from './home'

const { live, messages } = fill<{ live: { heading: string; text: string }; messages: { heading: string; intro: string } }>(data)

/**
 * Watch & Listen. The sentences are in data/watch.json and the list of messages in
 * data/messages.json; Facebook links come from the church facts.
 */
export const watch = {
  live: {
    heading: live.heading,
    /** Made of facts: "Join us on Facebook Live, Sundays at 9am." */
    text: `Join us on ${site.service.online.platform}, ${site.service.timeLabel}.`,
    verses: [live.text],
    /** Uses site.service.online.url. */
    link: { label: 'Go to our Facebook page', href: site.service.online.url },
    /** The lit screen: the real room, described in the same words as on Home. */
    screen: { image: home.plate.image, alt: home.plate.alt },
  },

  /** Click-to-load placeholder for the Facebook Page Plugin (nothing loads from Facebook until clicked). */
  facebook: {
    heading: 'From Our Facebook Page',
    note: 'These posts come straight from Facebook. When you load them, Facebook sees your device’s internet address and that you are on our website. It may set cookies, and use what it sees for ads.',
    button: 'Load Facebook posts',
    /** title attribute for the iframe once loaded. */
    iframeTitle: 'The Way Praise and Worship on Facebook',
    /** Fallback for readers who would rather not load it here. */
    fallbackLabel: 'Open our page on Facebook instead',
  },

  messages: {
    heading: messages.heading,
    intro: messages.intro,
    /** Uses site.social.facebookVideos. */
    allVideos: { label: 'See all videos on Facebook', href: site.social.facebookVideos },
    /** Shown before the scripture reference, e.g. "Reading: Psalm 23". */
    scriptureLabel: 'Reading',
    watchLabel: 'Watch',
  },
} as const
