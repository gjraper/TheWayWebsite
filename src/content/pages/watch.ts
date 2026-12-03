import { site } from '../site'

/**
 * Watch & Listen — chapter V. Words only; the message list lives in src/content/sermons.ts.
 * Facebook links come from site.ts.
 */
export const watch = {
  live: {
    heading: 'Join Us Live',
    /** → "Join us on Facebook Live, Sundays at 9am." */
    text: `Join us on ${site.service.online.platform}, ${site.service.timeLabel}.`,
    verses: [
      // TODO(content): confirm the online community can comment / send prayer requests during the stream.
      'Worship with us from your living room, your car or wherever this Sunday finds you. You can sing along, share a prayer request in the comments and say hello to our online community.',
    ],
    /** Uses site.service.online.url. */
    link: { label: 'Go to our Facebook page', href: site.service.online.url },
  },

  /** Click-to-load placeholder for the Facebook Page Plugin (nothing loads from Facebook until clicked). */
  facebook: {
    heading: 'From Our Facebook Page',
    note: 'Loading this shows posts and videos from Facebook. Facebook may set cookies and collect information when it loads.',
    button: 'Load Facebook posts',
    /** title attribute for the iframe once loaded. */
    iframeTitle: 'The Way Praise and Worship on Facebook',
    /** Fallback for readers who would rather not load it here. */
    fallbackLabel: 'Open our page on Facebook instead',
  },

  messages: {
    heading: 'Recent Messages',
    intro: 'Missed a Sunday, or want to hear a message again? Recent services are saved on our Facebook page.',
    /** Uses site.social.facebookVideos. */
    allVideos: { label: 'See all videos on Facebook', href: site.social.facebookVideos },
    /** Shown before the scripture reference, e.g. "Reading: Psalm 23". */
    scriptureLabel: 'Reading',
    watchLabel: 'Watch',
  },
} as const
