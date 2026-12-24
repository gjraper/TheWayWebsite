import data from '../data/home.json'
import { fill } from '../fill'

interface HomeWords {
  welcome: string
  heart: { heading: string; who: string; path: string; quote: string }
  gather: { heading: string; intro: string; inPersonTitle: string; inPersonText: string; onlineTitle: string; onlineText: string }
  joinUs: { heading: string; text: string }
  description: string
}
const words = fill<HomeWords>(data)
const { heart, gather } = words

/** Home. The words are in data/home.json; pictures, links and button labels are here. */
export const home = {
  /** Under the logo. Together with it, this is the page's title. */
  title: 'Praise & Worship',
  welcome: words.welcome,
  /** For search engines (chapters.ts). */
  description: words.description,
  plate: {
    image: 'stage',
    alt: 'The sanctuary stage at The Way: drum kit, microphones and a screen reading “Sinners turned to Salvation”.',
    caption: 'The sanctuary, where we gather each Sunday',
  },
  heart: {
    heading: heart.heading,
    verses: [heart.who, heart.path],
    quote: heart.quote,
    link: { label: 'Read our full story', to: '/about' },
  },
  gather: {
    heading: gather.heading,
    intro: gather.intro,
    inPerson: { title: gather.inPersonTitle, text: gather.inPersonText },
    online: { title: gather.onlineTitle, text: gather.onlineText },
    calendarLabel: 'Add Sunday worship to your calendar',
    /** Text link to the Plan Your Visit chapter. */
    visitLink: { label: 'Planning your first visit?', to: '/visit' },
  },
} as const

export const joinUs = {
  heading: words.joinUs.heading,
  text: words.joinUs.text,
  cta: 'Get Directions',
  /** Secondary text link under the button, to the Plan Your Visit chapter. */
  visitLink: { label: 'Plan your first visit', to: '/visit' },
} as const
