import data from '../data/visit.json'
import { fill } from '../fill'
import { site } from '../site'

interface VisitWords {
  intro: string
  online: string
  firstSunday: { heading: string; intro: string; steps: { time?: string; title: string; text: string }[] }
  wear: string
  parking: string
  kids: string
  /** Left out until somebody has tried the entrance. */
  accessibility?: string
  onlineInstead: string
  questions: { q: string; a: string }[]
}
const words = fill<VisitWords>(data)

/**
 * Plan Your Visit. The words are in data/visit.json, the day, time, address and links in
 * data/church.json; headings of the short notes and labels are here.
 */
export const visit = {
  intro: words.intro,

  whenWhere: {
    heading: 'When & Where',
    /**
     * One sentence, set as a poster: “We gather Sundays at 9am, at 11010 Georgian Dr, Austin, TX 78753.”
     * Only the joining words live here; the time and the address are facts.
     */
    sentence: {
      gather: 'We gather',
      time: `${site.service.timeLabel},`,
      at: 'at',
      street: `${site.address.street},`,
      city: `${site.address.city}, ${site.address.region} ${site.address.postalCode}.`,
    },
    online: words.online,
    /** Uses site.address.mapsUrl. */
    directionsLabel: 'Get Directions',
    /** Uses site.calendarFile. */
    calendarLabel: 'Add Sunday worship to your calendar',
  },

  firstSunday: words.firstSunday,

  wear: { heading: 'What to Wear', verses: [words.wear] },
  parking: { heading: 'Parking', verses: [words.parking] },
  kids: { heading: 'Kids', verses: [words.kids] },
  accessibility: { heading: 'Accessibility', verses: words.accessibility ? [words.accessibility] : [] },

  online: {
    heading: 'Online Instead?',
    verses: [words.onlineInstead],
    link: { label: 'Watch & Listen', to: '/watch' },
  },

  faq: { heading: 'Questions You May Have', items: words.questions },
} as const
