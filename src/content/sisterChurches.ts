/** The congregations beside ours, from data/sister-churches.json. */
import data from './data/sister-churches.json'
import { fill } from './fill'

export interface SisterChurch {
  name: string
  /** Service line, written in the church's own language. */
  service: string
  /** Only when it is not English, the language of the page. */
  lang?: string
  address?: string
  mapsUrl?: string
  facebookUrl?: string
}

export const sisterChurches: SisterChurch[] = fill<{ churches: SisterChurch[] }>(data).churches
  .map(({ lang, ...c }) => (lang === 'en' ? c : { ...c, lang }))
