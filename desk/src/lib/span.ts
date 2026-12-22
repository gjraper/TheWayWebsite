/** How long something takes, and an end that moves along with its start. */
import { isTime } from '../../../src/content/schema'

const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3))
const two = (n: number) => String(n).padStart(2, '0')

/** Minutes from start to end. undefined when one is missing, or when it does not end after it starts. */
export function lasts(start?: string, end?: string): number | undefined {
  const n = isTime(start) && isTime(end) ? minutes(end) - minutes(start) : 0
  return n > 0 ? n : undefined
}
/** The end of something that starts then and takes so long. undefined = past midnight. */
export function endAfter(start: string, length: number): string | undefined {
  const n = minutes(start) + length
  return n < 24 * 60 ? `${two(Math.floor(n / 60))}:${two(n % 60)}` : undefined
}
/** 45 minutes · an hour · an hour and a half · 2 hours and 15 minutes */
export function lengthWords(n: number): string {
  const h = Math.floor(n / 60), m = n % 60
  if (!h) return m === 30 ? 'half an hour' : m === 1 ? 'a minute' : `${m} minutes`
  if (m === 30) return h === 1 ? 'an hour and a half' : `${h} and a half hours`
  return `${h === 1 ? 'an hour' : `${h} hours`}${m ? ` and ${m} minutes` : ''}`
}
