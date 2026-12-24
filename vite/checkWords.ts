import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { checkDoc, docs } from '../src/content/schema'

/** The build is the last gate: a data file that breaks the rulebook stops it, and the site that is up stays up. */
export function checkWords(dir = 'src/content/data'): void {
  const wrong = docs.flatMap(({ id }) =>
    checkDoc(id, JSON.parse(readFileSync(join(dir, `${id}.json`), 'utf8'))).map(p => `${id}.json, ${p.at.join(' › ')}: ${p.message}`))
  if (wrong.length) throw new Error(`Words that do not follow src/content/schema.ts:\n  ${wrong.join('\n  ')}`)
}
