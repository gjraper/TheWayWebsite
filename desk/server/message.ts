/**
 * The message of a Desk commit. The last paragraph is read again by the history and by undo:
 *
 *   Desk: Home, Calendar events
 *
 *   Desk-What: Home
 *   Desk-What: Calendar events
 *   Desk-Detail: Calendar events, Prayer Night: starts
 *   Desk-File: src/content/data/home.json <blob before, or -> <blob after, or ->
 */
import { writable } from './files.ts'

export interface Touched { path: string; before: string | null; after: string | null }

/** One line of plain words: no line breaks, and none of the signs that mean something to git or GitHub, such as @ # [ < or GH-1. */
export const plain = (s: string, max = 80) =>
  [...s.normalize('NFC').replace(/[^\p{L}\p{M}\p{N} .,:;!?…'’“”"()&+-]/gu, ' ').replace(/\b(GH)-(?=\d)/gi, '$1 ').replace(/ +/g, ' ').trim()].slice(0, max).join('').trim()

/** The editor's name for the history. Never an address: some accounts have theirs as the name. */
export const authorName = (name: string) => (name.includes('@') ? '' : plain(name, 60).replace(/[^\p{L}\p{M}\p{N} .'’-]/gu, '').trim()) || 'An editor'

/** `details`: what changed, in a few words each. Only the first ones: a commit message is not a book. */
export function makeMessage(what: string[], details: string[], files: Touched[]): string {
  const names = what.map(w => plain(w, 120)), few = [...details.slice(0, 12), ...(details.length > 12 ? ['and more'] : [])].map(d => plain(d, 200)).filter(Boolean)
  const first = names.slice(0, 3).join(', ') + (names.length > 3 ? ` and ${names.length - 3} more` : '')
  return [`Desk: ${first}`, '', ...names.map(w => `Desk-What: ${w}`), ...few.map(d => `Desk-Detail: ${d}`), ...files.map(f => `Desk-File: ${f.path} ${f.before ?? '-'} ${f.after ?? '-'}`)].join('\n')
}

export function readMessage(message: string): { what: string[]; details: string[]; files: Touched[] } | null {
  if (!message.startsWith('Desk: ')) return null
  const what: string[] = [], details: string[] = [], files: Touched[] = []
  for (const line of message.trimEnd().split('\n\n').at(-1)!.split('\n')) {
    const w = /^Desk-What: (.+)$/.exec(line), d = /^Desk-Detail: (.+)$/.exec(line), f = /^Desk-File: (\S+) (-|[0-9a-f]{40}) (-|[0-9a-f]{40})$/.exec(line)
    if (w) what.push(w[1]!)
    else if (d) details.push(d[1]!)
    else if (f && writable(f[1]!)) files.push({ path: f[1]!, before: f[2] === '-' ? null : f[2]!, after: f[3] === '-' ? null : f[3]! })
    else return null
  }
  return files.length ? { what, details, files } : null
}
