import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { chapters } from '@/content/chapters'
import { events } from '@/content/events'
import { fill } from '@/content/fill'
import { about } from '@/content/pages/about'
import { calendarPage } from '@/content/pages/calendar'
import { home, joinUs } from '@/content/pages/home'
import { sisterChurchesPage } from '@/content/pages/sisterChurchesPage'
import { visit } from '@/content/pages/visit'
import { watch } from '@/content/pages/watch'
import { checkDoc, docs, type ToConfirm } from '@/content/schema'
import { sermons } from '@/content/sermons'
import { sisterChurches } from '@/content/sisterChurches'
import { fullAddress, site } from '@/content/site'
import { checkWords } from '../vite/checkWords'

const read = (name: string) => JSON.parse(readFileSync(`src/content/data/${name}.json`, 'utf8'))

describe('the words in src/content/data', () => {
  it.each(docs.map(d => d.id))('%s follows the rulebook', (id) => {
    expect(checkDoc(id, read(id))).toEqual([])
  })
  it('has a file for every document and no others', () => {
    expect(readdirSync('src/content/data').sort()).toEqual([...docs.map(d => d.id), 'to-confirm'].map(id => `${id}.json`).sort())
  })
  it('stops the build, and says where, when a file breaks the rules', () => {
    expect(() => checkWords()).not.toThrow()
    const dir = mkdtempSync(join(tmpdir(), 'words-'))
    cpSync('src/content/data', dir, { recursive: true })
    const church = read('church')
    writeFileSync(join(dir, 'church.json'), JSON.stringify({ ...church, service: { start: '10:00', end: '09:00' } }))
    expect(() => checkWords(dir)).toThrow(/church\.json, service › end: The service must end after it starts/)
    rmSync(dir, { recursive: true })
  })
})

describe('the calendar', () => {
  it('gives an event the link to our Facebook page only when it says that it is streamed', () => {
    const written: { id: string; online?: boolean }[] = read('events').events
    for (const { id, online } of written) expect(events.find(e => e.id === id)!.url, id).toBe(online ? site.service.online.url : undefined)
    expect(events.find(e => e.id === 'sunday-worship')!.url).toBe(site.service.online.url)
    for (const e of events) expect(e).not.toHaveProperty('online')
  })
})

describe('{tokens}', () => {
  it('are filled in all the way down; other words in braces stay', () => {
    expect(fill({ a: '{early}, {times} to {end}', b: ['{address}', { c: '{time}{time}', d: '{other} {constructor}' }], n: 3, yes: true }))
      .toEqual({ a: `${site.service.earlyShort}, ${site.service.timeLabel} to ${site.service.endShort}`, b: [fullAddress, { c: site.service.timeShort.repeat(2), d: '{other} {constructor}' }], n: 3, yes: true })
  })
  it('are filled in everywhere on the site', () => {
    expect(JSON.stringify([chapters, events, sermons, sisterChurches, home, joinUs, visit, about, watch, calendarPage, sisterChurchesPage])).not.toMatch(/\{\w+\}/)
  })
})

describe("the website's own address", () => {
  it('is one that shared links and search engines can use: https, and no slash at the end', () => {
    expect(site.url).toMatch(/^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)+$/)
  })
})

describe('what the church still has to confirm', () => {
  const list: ToConfirm[] = read('to-confirm')
  it.each(list.map(t => [t.at.join(' › '), t] as const))('%s is there', (_name, { at, question }) => {
    // Each step is a field, a place in a list, or the id of an item in a list.
    const found = at.slice(1).reduce<any>((v, key) => (Array.isArray(v) ? v.find(x => x?.id === key) ?? v[Number(key)] : v?.[key]), read(at[0]!))
    expect(found).toBeDefined()
    expect(question).toMatch(/\?$|\? /)
  })
  it('asks once about each', () => {
    expect(new Set(list.map(t => t.at.join('/'))).size).toBe(list.length)
  })
})
