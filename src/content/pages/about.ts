import data from '../data/about.json'
import { fill } from '../fill'

interface AboutWords {
  beliefs: { heading: string; opening: string; truthsIntro: string; truths: string[]; closing: string }
  story: { heading: string; opening: string; quote: string; pastorHeading: string; pastor: string[] }
}
const { beliefs, story } = fill<AboutWords>(data)

/** About Us. The words are in data/about.json. */
export const about = {
  plate: {
    image: 'turf',
    alt: 'The church grounds: a wide green lawn under a clear blue sky, bordered by tall trees.',
    caption: 'Our grounds in north Austin',
  },
  beliefs: {
    heading: beliefs.heading,
    verses: [beliefs.opening],
    truthsIntro: beliefs.truthsIntro,
    /** Names the list for screen readers. */
    truthsLabel: `${['Three', 'Four', 'Five', 'Six', 'Seven'][beliefs.truths.length - 3]} core truths`,
    truths: beliefs.truths,
    closing: beliefs.closing,
  },
  story,
} as const
