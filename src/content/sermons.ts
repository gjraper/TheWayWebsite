/** Recent messages for the Watch & Listen chapter, newest first, from data/messages.json. */
import data from './data/messages.json'
import { fill } from './fill'

export interface Sermon {
  title: string
  /** YYYY-MM-DD (the Sunday it was preached). */
  date: string
  speaker: string
  /** Bible reference, e.g. "Psalm 23"; left out if none. */
  scripture?: string
  url: string
}

export const sermons = fill<{ messages: Sermon[] }>(data).messages
