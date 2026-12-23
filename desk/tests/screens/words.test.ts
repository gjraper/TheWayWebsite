import { describe, expect, it } from 'vitest'
import church from '../fixtures/data/church.json'
import { dateWords, datesOf, eventSentence, fill, pastWords, repeatFor, repeatOptions, shorten, spanWords, tokenValues, tokensIn, whenWords, wordDiff, type EventValue } from '../../src/lib/words'

const labels = (d: string) => repeatOptions(d).map(o => o.label)

describe('how an event repeats, from its date', () => {
  it('offers the week and the month', () => {
    expect(labels('2026-12-19')).toEqual(['Never', 'Every week on Saturday', 'Every month on the third Saturday'])
  })
  it('offers “fourth” and “last” when it is both, and only “last” for a fifth', () => {
    expect(labels('2027-02-26').slice(2)).toEqual(['Every month on the fourth Friday', 'Every month on the last Friday'])
    expect(labels('2027-01-29').slice(2)).toEqual(['Every month on the last Friday'])
  })
  it('keeps a choice made earlier on the list', () => {
    expect(repeatOptions('2026-12-19', { freq: 'monthly', weekday: 5, nth: 1 }).at(-1)!.label).toBe('Every month on the first Friday')
  })
  it('follows the date when it moves', () => {
    expect(repeatFor('2026-12-19', { freq: 'monthly', weekday: 5, nth: 1 })).toEqual({ freq: 'monthly', weekday: 6, nth: 3 })
    expect(repeatFor('2027-02-26', { freq: 'monthly', weekday: 0, nth: -1 })).toEqual({ freq: 'monthly', weekday: 5, nth: -1 })
    expect(repeatFor('2027-02-26', { freq: 'weekly' })).toEqual({ freq: 'weekly' })
  })
})

describe('the sentence that says an event back', () => {
  const t = tokenValues(church), night: EventValue = { id: 'x', title: 'Prayer Night', date: '2026-12-04', start: '19:00', end: '20:30', repeat: { freq: 'monthly', weekday: 5, nth: 1 }, location: '{address}' }
  const say = (e: Partial<EventValue>) => eventSentence({ ...night, ...e }, t, '2026-12-21')

  it('monthly, weekly, once', () => {
    expect(say({})).toBe('Prayer Night, the first Friday of every month, 7 to 8:30pm, at 11010 Georgian Dr')
    expect(say({ repeat: { freq: 'weekly' } })).toContain(', every Friday, 7 to')
    expect(say({ repeat: undefined, date: '2026-12-31', end: undefined, location: undefined })).toBe('Prayer Night, on Thursday, December 31, 7pm')
  })
  it('the start, the end and the dates that are skipped', () => {
    expect(say({ date: '2027-01-01', until: '2027-06-30', exceptions: ['2027-02-05', '2027-03-05'] })).toBe('Prayer Night, the first Friday of every month, 7 to 8:30pm, at 11010 Georgian Dr, starting Friday, January 1, 2027, until Wednesday, June 30, 2027, cancelled on Friday, February 5, 2027 and Friday, March 5, 2027')
  })
  it('says when it is cancelled', () => {
    expect(say({ repeat: undefined, date: '2026-12-31', location: undefined, cancelled: true })).toBe('Prayer Night, on Thursday, December 31, 7 to 8:30pm, cancelled')
  })
  it('does not stumble over a half-filled form', () => {
    expect(eventSentence({ id: '', title: '', date: '' }, t)).toBe('This event')
    expect(datesOf([{ id: 'a', title: '', date: '' }], '2026-12-01', '2027-01-01')).toEqual([])
  })
  it('hours', () => {
    expect([spanWords('11:00', '13:00'), spanWords('12:00', '14:00'), spanWords('22:00'), spanWords('09:00', '10:30')]).toEqual(['11am to 1pm', 'noon to 2pm', '10pm', '9 to 10:30am'])
  })
})

it('dates that are called off stay on the list, marked', () => {
  const e: EventValue = { id: 'a', title: 'A', date: '2026-12-02', repeat: { freq: 'weekly' }, exceptions: ['2026-12-09'] }
  expect(datesOf([e], '2026-12-01', '2026-12-16').map(o => [o.date, o.off])).toEqual([['2026-12-02', false], ['2026-12-09', true], ['2026-12-16', false]])
  expect(datesOf([{ id: 'b', title: 'B', date: '2026-12-24', cancelled: true }], '2026-12-01', '2027-01-01').map(o => [o.date, o.off])).toEqual([['2026-12-24', true]])
})

it('gives the year for a day that has passed, and for another year', () => {
  expect(['2026-12-21', '2026-12-31', '2026-01-09', '2027-01-09'].map(d => dateWords(d, '2026-12-21'))).toEqual(['Monday, December 21', 'Thursday, December 31', 'Friday, January 9, 2026', 'Saturday, January 9, 2027'])
})

it('tokens turn into the website’s own words', () => {
  const t = tokenValues(church)
  expect(fill('{early}, {times} until {end}, {nothing}', t)).toBe('8:45am, Sundays at 9am until 10:30am, {nothing}')
  expect(tokensIn('{time} and {end}')).toEqual(['time', 'end'])
})

it('says when something happened', () => {
  const now = new Date(2026, 11, 21, 15, 0)
  const at = (...a: [number, number, number, number]) => whenWords(new Date(2026, ...a).toISOString(), now)
  expect([at(11, 21, 14, 59), at(11, 21, 14, 30), at(11, 21, 9, 5), at(11, 20, 23, 0), at(11, 17, 12, 0), at(10, 2, 9, 0)])
    .toEqual(['just now', '30 minutes ago', 'today at 9:05am', 'yesterday at 11pm', 'on Thursday at noon', 'on November 2'])
})

it('says the history in one breath', () => {
  expect(pastWords(['Undone: Home', 'Undone: About Us'])).toBe('Undone: Home, About Us')
  expect(pastWords(['Home', 'Confirmed: Calendar'])).toBe('Home, Confirmed: Calendar')
})

describe('marking the words that changed', () => {
  const marks = (a: string, b: string) => { const d = wordDiff(a, b); return [d.before.filter(p => p.mark).map(p => p.text), d.after.filter(p => p.mark).map(p => p.text)] }
  it('marks words, not letters, and a phrase as one', () => {
    expect(marks('We begin in song and praise. Sing.', 'We begin in joyful song. Sing.')).toEqual([['song and praise.'], ['joyful song.']])
    expect(marks('one two three', 'one three')).toEqual([['two '], []].map(x => x.length ? [expect.stringContaining('two')] : []))
  })
  it('loses nothing', () => {
    const a = 'The quick brown  fox\n\njumps over', b = 'A quick fox\njumps right over it'
    const d = wordDiff(a, b)
    expect([d.before.map(p => p.text).join(''), d.after.map(p => p.text).join('')]).toEqual([a, b])
  })
  it('is quick with a very long post, and cuts what did not change', () => {
    const long = 'word and '.repeat(5000), t = performance.now()
    const d = shorten(wordDiff(`${long}old end`, `${long}new end`).after)
    expect(performance.now() - t).toBeLessThan(1000)
    expect(d.map(p => p.text).join('').length).toBeLessThan(200)
  })
})
