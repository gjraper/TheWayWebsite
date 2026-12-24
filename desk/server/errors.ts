/** Something the editor should know. The message is shown as it is, so it is written for them. */
export class Refuse extends Error {
  constructor(public status: number, message: string, public more: object = {}) { super(message) }
}

/** Something for the log. The editor gets a general sentence; the message holds no names, addresses or secrets. */
export class Fault extends Error {}

/** Errors of other code can quote what was sent to them, so of those only the kind and the place are logged. */
export function log(where: string, e: unknown) {
  const err = e instanceof Error ? e : new Error('unknown')
  const place = (err.stack ?? '').split('\n').filter(l => /^\s+at /.test(l)).slice(0, 3).map(l => l.trim()).join(' | ')
  console.error(`[desk] ${where}: ${err instanceof Fault ? err.message : `${err.name} ${place}`}`)
}
