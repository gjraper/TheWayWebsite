/** The Desk's own server. The calls and their answers are listed in docs/decisions/0008-the-desk.md. */
import type { Failure } from '../server/types'

export type { Change as Sent, Content, HistoryItem as Past, Session, User } from '../server/types'
type Told = NonNullable<Failure['problems']>

/** The server said no, or did not answer. `message` can be shown as it is. */
export class Refused extends Error {
  status: number
  problems: Told
  constructor(message: string, status: number, data: Partial<Failure> = {}) {
    super(message)
    this.status = status
    this.problems = data.problems ?? []
  }
}

/** Called when the sign-in has run out (12 hours), whatever was being done. */
let onExpired = () => {}
export const whenExpired = (f: () => void) => { onExpired = f }

export async function call<T>(path: string, body?: unknown): Promise<T> {
  let r: Response
  try {
    r = await fetch(path, body === undefined ? { cache: 'no-store' } : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  } catch { throw new Refused('There is no connection right now. Nothing is lost. Please try again in a moment.', 0) }
  const data = await r.json().catch(() => ({}))
  if (r.ok) return data as T
  if (r.status === 401) onExpired()
  throw new Refused(data.error || 'Something went wrong at our end. Nothing is lost. Please try again in a moment.', r.status, data)
}
export const signInLink = (to: string) => `/api/login?to=${encodeURIComponent(to)}`
