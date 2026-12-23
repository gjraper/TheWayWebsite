import { afterEach, describe, expect, it, vi } from 'vitest'
import { docs, type Field } from '../../../src/content/schema'
// The words of the tests stay as they are when staff change the real ones.
import about from '../fixtures/data/about.json'
import events from '../fixtures/data/events.json'
import visit from '../fixtures/data/visit.json'
import { clone, diff, locate, merge, pair, same, summary, tidy } from '../../src/lib/change'

afterEach(() => { vi.useRealTimers() })
const doc = (id: string) => docs.find(d => d.id === id)!
const V = doc('visit'), steps = (V.fields.find(f => f.key === 'firstSunday') as Extract<Field, { type: 'group' }>).fields.find(f => f.key === 'steps') as Extract<Field, { type: 'list' }>
const edit = <T>(v: T, f: (v: T) => void) => { const c = clone(v); f(c); return c }

describe('tidy', () => {
  it('leaves every published page exactly as it is', () => {
    for (const [id, v] of [['visit', visit], ['events', events], ['about', about]] as const) expect(same(tidy(doc(id).fields, v), v), id).toBe(true)
  })
  it('trims, and leaves out what is empty and optional', () => {
    const v = tidy(V.fields, edit(visit, x => { x.kids = '  Hello. '; x.page.line = ''; x.firstSunday.steps[0]!.time = ' ' }))
    expect(v.kids).toBe('Hello.')
    expect(v.page).not.toHaveProperty('line')
    expect(v.firstSunday.steps[0]).not.toHaveProperty('time')
  })
})

describe('pair', () => {
  const names = (a: { title: string }[], b: { title: string }[]) => [...pair(steps, a, b)].map(([i, j]) => [a[i]!.title, b[j]!.title])
  it('knows an item after it moved, and after its title changed', () => {
    const now = edit(visit.firstSunday.steps, s => { s.reverse(); s[4]!.title = 'Come in' })
    expect(names(visit.firstSunday.steps, now)).toContainEqual(['Arrive', 'Come in'])
    expect(pair(steps, visit.firstSunday.steps, now).size).toBe(5)
  })
  it('does not take a new item for a removed one', () => {
    const now = edit(visit.firstSunday.steps, s => { s.splice(1, 1, { title: 'Baptism', text: 'Something else entirely.' } as never); s.pop() })
    expect(pair(steps, visit.firstSunday.steps, now).has(1)).toBe(false)
  })
})

describe('diff', () => {
  const now = edit(visit, v => {
    v.parking = 'Park behind the church.'
    v.firstSunday.steps[1]!.text = 'We sing.'
    v.firstSunday.steps.splice(2, 1)
    v.questions.push({ q: 'Is there coffee?', a: 'Yes.' })
    v.questions.unshift(v.questions.splice(1, 1)[0]!)
  })
  const changes = diff(V.fields, visit, now)

  it('names every change, and nothing else', () => {
    expect(changes.map(c => c.kind).sort()).toEqual(['added', 'order', 'removed', 'text', 'text'])
    expect(changes.find(c => c.label === 'Parking')).toMatchObject({ before: visit.parking, after: 'Park behind the church.' })
    expect(changes.find(c => c.after === 'We sing.')).toMatchObject({ where: 'Your first Sunday · The morning, step by step · Worship', at: ['firstSunday', 'steps', '1', 'text'] })
    expect(changes.find(c => c.kind === 'removed')!.label).toBe('Step removed: The Message')
  })
  it('puts back one change and leaves the others', () => {
    for (const c of changes) {
      const v = clone(now)
      c.revert(v)
      expect(diff(V.fields, visit, v).length, c.label).toBe(changes.length - 1)
    }
  })
  it('puts back all of them, one after the other', () => {
    const v = clone(now)
    for (let left = diff(V.fields, visit, v); left.length; left = diff(V.fields, visit, v)) left[0]!.revert(v)
    expect(v).toEqual(visit)
  })
})

describe('switches and called-off dates', () => {
  const E = doc('events'), [study, eve] = [0, 3]
  const said = (f: (e: any) => void, g: (e: any) => void = () => {}) => { const a = edit(events, g); return diff(E.fields, a, edit(a, f)).map(c => c.say) }
  it('are said in a sentence, never as an empty field', () => {
    vi.setSystemTime('2026-12-21T18:00:00Z')
    expect(said(e => { delete e.events[study].draft })).toEqual(['Midweek Bible Study is now confirmed. “To be confirmed” goes away, and it is sent to people’s phones.'])
    expect(said(e => { e.events[study].draft = true }, e => { delete e.events[study].draft })[0]).toContain('is not confirmed any more')
    expect(said(e => { e.events[eve].cancelled = true })).toEqual(['Cancelled: Christmas Eve Service, Thursday, December 24. The website shows it crossed out.'])
    expect(said(e => { delete e.events[eve].cancelled }, e => { e.events[eve].cancelled = true })).toEqual(['On again: Christmas Eve Service, Thursday, December 24.'])
    expect(said(e => { e.events[study].exceptions = ['2026-12-23', '2027-01-06'] }, e => { e.events[study].exceptions = ['2026-12-16', '2026-12-23'] })).toEqual(['Cancelled: Midweek Bible Study, Wednesday, January 6, 2027. The website shows it crossed out. On again: Midweek Bible Study, Wednesday, December 16, 2026.'])
    expect(said(e => { e.sunday.exceptions = ['2026-12-27'] })).toEqual(['Cancelled: Sunday Worship, Sunday, December 27. The website shows it crossed out.'])
    expect(said(e => { e.events[study].draft = false }, e => { delete e.events[study].draft })).toEqual([])
  })
  it('leaves other changes to before and after', () => {
    expect(said(e => { e.events[study].start = '18:00' })).toEqual([undefined])
  })
})

describe('the changes in a few words', () => {
  it('names the event, the part of the page or the item', () => {
    vi.setSystemTime('2026-12-21T18:00:00Z')
    expect(summary(doc('events'), events, edit(events, (e: any) => { e.events[0].exceptions = ['2026-12-23']; e.events[1].start = '18:00'; e.events.pop(); delete e.events[2].draft; e.events[3].cancelled = true })))
      .toEqual(['Midweek Bible Study: cancelled on Wednesday, December 23', 'Prayer Night: starts', 'Community Meal: confirmed', 'Christmas Eve Service: cancelled', 'Event removed: Watch Night Service'])
    expect(summary(V, visit, edit(visit, v => { v.kids = 'New.'; v.firstSunday.heading = 'New'; v.questions[0]!.a = 'New.'; v.questions.push({ q: 'Coffee?', a: 'Yes.' }) })))
      .toEqual(['Your first Sunday: heading', 'Kids', `“${visit.questions[0]!.q}”: answer`, 'New question: Coffee?'])
  })
  it('stops after six, and says nothing about what is new, gone or the same', () => {
    const all = summary(V, visit, edit(visit, v => { for (const s of v.firstSunday.steps) { s.title += '!'; s.text = 'New.' } }))
    expect([all.length, all.at(-1)]).toEqual([7, 'and 4 more'])
    expect([summary(V, null, visit), summary(V, visit, null), summary(V, visit, visit)]).toEqual([[], [], []])
  })
})

describe('merge', () => {
  const mine = edit(visit, v => { v.kids = 'Mine.'; v.parking = 'My parking.'; v.firstSunday.steps[0]!.title = 'Come in' })
  const theirs = edit(visit, v => { v.wear = 'Theirs.'; v.parking = 'Their parking.'; v.firstSunday.steps[0]!.time = '8:50am'; v.questions.unshift({ q: 'New?', a: 'Yes.' }) })

  it('keeps what only one of us changed, down to the field of an item', () => {
    const { value } = merge(V.fields, visit, mine, theirs)
    expect(value).toMatchObject({ kids: 'Mine.', wear: 'Theirs.' })
    expect(value.firstSunday.steps[0]).toMatchObject({ title: 'Come in', time: '8:50am' })
    expect(value.questions).toHaveLength(6)
  })
  it('asks only about the same words, and follows the answer', () => {
    expect(merge(V.fields, visit, mine, theirs).clashes).toMatchObject([{ id: 'parking', label: 'Parking', mine: 'My parking.', theirs: 'Their parking.' }])
    expect(merge(V.fields, visit, mine, theirs).value.parking).toBe('My parking.')
    expect(merge(V.fields, visit, mine, theirs, { parking: 'theirs' }).value.parking).toBe('Their parking.')
  })
  it('joins lists: my new event, their cancelled one, and an event we both changed', () => {
    const E = doc('events').fields
    const a = edit(events, e => { e.events.push({ ...e.events[0]!, id: 'mine' }); e.events[1]!.title = 'My night' })
    const b = edit(events, e => { e.events.splice(0, 1); e.events[0]!.title = 'Their night' })
    const { value, clashes } = merge(E, events, a, b)
    expect(value.events.map((e: { id: string }) => e.id)).toEqual(['prayer-night', 'community-meal', 'christmas-eve-2026', 'watch-night-2026', 'mine'])
    expect(clashes).toHaveLength(1)
  })
  it('never asks about called-off dates: both count', () => {
    const E = doc('events').fields, off = (dates?: string[]) => edit(events, (e: any) => { if (dates) e.sunday.exceptions = dates; else delete e.sunday.exceptions })
    const joined = (from?: string[], mine?: string[], theirs?: string[]) => { const r = merge(E, off(from), off(mine), off(theirs)); return [r.value.sunday.exceptions, r.clashes.length] }
    expect(joined(undefined, ['2026-12-27'], ['2027-01-24'])).toEqual([['2026-12-27', '2027-01-24'], 0])
    expect(joined(['2026-12-27'], undefined, ['2026-12-27', '2027-01-24'])).toEqual([['2027-01-24'], 0])
    expect(joined(['2026-12-27', '2027-01-24'], ['2026-12-27'], ['2027-01-24'])).toEqual([undefined, 0])
  })
  it('asks when one of us removed what the other changed', () => {
    const E = doc('events').fields
    const a = edit(events, e => { e.events[1]!.title = 'My night' }), b = edit(events, e => { e.events.splice(1, 1) })
    expect(merge(E, events, a, b).clashes).toMatchObject([{ id: 'events.1', theirs: 'Removed' }])
    expect(merge(E, events, a, b, { 'events.1': 'theirs' }).value.events).toHaveLength(4)
    expect(merge(E, events, a, b, { 'events.1': 'mine' }).value.events).toHaveLength(5)
  })
})

describe('locate', () => {
  it('follows an item that moved, and an event by its name', () => {
    const now = edit(visit, v => { v.firstSunday.steps.unshift(v.firstSunday.steps.splice(1, 1)[0]!) })
    expect(locate(V, visit, now, ['firstSunday', 'steps', '1', 'time'])).toEqual(['firstSunday', 'steps', '0', 'time'])
    expect(locate(doc('events'), events, edit(events, e => { e.events.shift() }), ['events', 'prayer-night'])).toEqual(['events', '0'])
  })
  it('says when it is gone', () => {
    expect(locate(V, visit, edit(visit, v => { v.firstSunday.steps.splice(1, 1) }), ['firstSunday', 'steps', '1'])).toBeNull()
    expect(locate(V, visit, visit, ['nowhere'])).toBeNull()
  })
})
