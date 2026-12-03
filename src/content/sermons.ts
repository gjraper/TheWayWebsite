/**
 * Recent messages for the Watch & Listen chapter, newest first.
 * Each links to the recording (usually on Facebook). To add one, copy an entry to the top.
 *
 * Every entry below is a PLACEHOLDER: replace the titles, dates, speakers, readings and
 * links with real recordings (paste the link to the individual Facebook video in `url`).
 */
import { site } from './site'

export interface Sermon {
  title: string
  /** YYYY-MM-DD (the Sunday it was preached). */
  date: string
  speaker: string
  /** Bible reference, e.g. "Psalm 23" — leave out if none. */
  scripture?: string
  url: string
}

export const sermons: Sermon[] = [
  {
    // TODO(content): placeholder — real title, date, speaker and video link; add the Scripture reading when known.
    title: 'Walking the Way Together',
    date: '2026-11-29',
    speaker: 'Pastor Anthony',
    url: site.social.facebookVideos,
  },
  {
    // TODO(content): placeholder — real title, date, speaker and video link; add the Scripture reading when known.
    title: 'A Grateful Heart',
    date: '2026-11-22',
    speaker: 'Pastor Anthony',
    url: site.social.facebookVideos,
  },
  {
    // TODO(content): placeholder — real title, date, speaker and video link; add the Scripture reading when known.
    title: 'The Power of Prayer',
    date: '2026-11-15',
    speaker: 'Pastor Anthony',
    url: site.social.facebookVideos,
  },
  {
    // TODO(content): placeholder — real title, date, speaker and video link; add the Scripture reading when known.
    title: 'Your Best Life Begins Now',
    date: '2026-11-08',
    speaker: 'Pastor Anthony',
    url: site.social.facebookVideos,
  },
]
