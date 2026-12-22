import data from '../data/sister-churches.json'
import { fill } from '../fill'
import { sisterChurches } from '../sisterChurches'
import { fullAddress, site } from '../site'

const { together, community } = fill<{ together: { heading: string; text: string; quote: string }; community: { heading: string; intro: string } }>(data)

/** Sister Churches. The words and the churches are in data/sister-churches.json. */
export const sisterChurchesPage = {
  plate: {
    image: 'sisterchurch',
    alt: 'A congregation standing in worship facing a lit stage with a pastor at the keyboard.',
    caption: 'Worship with a sister congregation',
    credit: 'Image from 1a Iglesia Apostolica de la Fe en Cristo Jesus',
  },
  together: {
    heading: together.heading,
    verses: [together.text],
    quote: together.quote,
  },
  community: {
    heading: community.heading,
    intro: community.intro,
    /** Link to a church's page on Facebook. */
    facebookLabel: 'Facebook Page',
    /** Names the list of service times for screen readers. */
    timesLabel: 'Sunday service times',
  },
} as const

export interface Congregation {
  id: string
  name: string
  service: string
  lang?: string
  address?: string
  mapsUrl?: string
  facebookUrl?: string
  /** The hour as the service line says it ("10am"); undefined if it names none. */
  hour?: string
}

/** The time of day named in a service line: "Join us on Sundays at 10am" → "10am". */
const hourIn = (line: string) => line.match(/\b\d{1,2}(?::\d{2})?\s?[ap]m\b/i)?.[0]
const minutesOf = (hour?: string) => {
  const [, h, m = '0', half] = hour?.match(/(\d+)(?::(\d+))?\s?([ap])/i) ?? []
  return h ? (Number(h) % 12) * 60 + Number(m) + (half!.toLowerCase() === 'p' ? 720 : 0) : Infinity
}

/** Every congregation of the house, this one included, in the order they gather on a Sunday. */
export const congregations: Congregation[] = [
  {
    name: site.name,
    service: site.service.timeLabel,
    address: fullAddress,
    mapsUrl: site.address.mapsUrl,
    facebookUrl: site.social.facebook,
  },
  ...sisterChurches,
]
  .map((c, i) => ({ ...c, id: `congregation-${i + 1}`, hour: hourIn(c.service) }))
  .sort((a, b) => minutesOf(a.hour) - minutesOf(b.hour) || 0)

/** True while every congregation meets at our own address: the page then shows them under one roof. */
export const oneAddress = congregations.every(c => c.address === fullAddress)
