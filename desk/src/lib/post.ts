/** The rules for publishing a post. The server asks the same (server/publish.ts). */
import { checkPost, isDate, type Problem } from '../../../src/content/schema'
import { todayIn } from '../../../src/lib/calendar'

/**
 * The rulebook, and: not before its day. The files are public, so a post for later would be readable
 * at once, and the website would only show it after the next publish.
 */
export function checkPostToday(value: unknown, today = todayIn()): Problem[] {
  const date = (value as { date?: unknown } | null)?.date
  return [...checkPost(value), ...(isDate(date) && date > today ? [{ at: ['date'], message: 'This day is still to come. Choose today, or keep the post here and publish it on that day.' }] : [])]
}
