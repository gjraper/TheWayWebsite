import { afterEach, describe, expect, it, vi } from 'vitest'
import type { SpecialService } from '@/lib/calendar'
import { nextService } from '@/lib/nextService'

// Fixed here, so that a new service time on the site does not break the reckoning below.
vi.mock('@/content/site', () => ({ site: { service: { start24h: '09:00', end24h: '10:30' } } }))

/** "2026-12-20T08:59" in Austin, given its UTC offset then (-6 winter, -5 summer). */
const austin = (local: string, offset = -6) => new Date(`${local}:00${offset === -6 ? '-06:00' : '-05:00'}`)
const day = (d: Date) => d.toISOString().slice(0, 10)
const seen = (now: Date, off: string[] = [], specials?: SpecialService[]) => {
  const n = nextService(now, off, specials)
  return `${n.state}${n.state === 'days' ? `:${n.days}` : ''} ${day(n.date)}${n.special ? ` ${n.special.title} at ${n.special.start}` : ''}${n.off ? `, not ${n.off.today ? 'today ' : ''}${day(n.off.date)}` : ''}`
}

describe('nextService (from Austin, whatever the reader’s clock says)', () => {
  it.each([
    ['Saturday noon', '2026-12-19T12:00', 'tomorrow 2026-12-20'],
    ['Saturday, one minute to midnight', '2026-12-19T23:59', 'tomorrow 2026-12-20'],
    ['Sunday midnight', '2026-12-20T00:00', 'today 2026-12-20'],
    ['Sunday 8:59', '2026-12-20T08:59', 'today 2026-12-20'],
    ['Sunday 9:00', '2026-12-20T09:00', 'live 2026-12-20'],
    ['Sunday 10:29', '2026-12-20T10:29', 'live 2026-12-20'],
    ['Sunday 10:30', '2026-12-20T10:30', 'days:7 2026-12-27'],
    ['Monday', '2026-12-21T09:15', 'days:6 2026-12-27'],
    ['Friday', '2026-12-25T07:00', 'days:2 2026-12-27'],
    ['over the year end', '2026-12-28T10:00', 'days:6 2027-01-03'],
    ['New Year’s Eve, late', '2026-12-31T23:59', 'days:3 2027-01-03'],
  ])('%s', (_name, local, expected) => expect(seen(austin(local))).toBe(expected))

  it('changes the clocks with Austin (spring 8 March, autumn 1 November 2026)', () => {
    expect(seen(austin('2026-03-07T23:30'))).toBe('tomorrow 2026-03-08')
    expect(seen(austin('2026-03-08T08:59', -5))).toBe('today 2026-03-08')
    expect(seen(austin('2026-03-08T09:00', -5))).toBe('live 2026-03-08')
    expect(seen(austin('2026-03-08T10:30', -5))).toBe('days:7 2026-03-15')
    expect(seen(austin('2026-10-31T12:00', -5))).toBe('tomorrow 2026-11-01')
    expect(seen(austin('2026-11-01T08:59'))).toBe('today 2026-11-01')
    expect(seen(austin('2026-11-01T09:00'))).toBe('live 2026-11-01')
  })

  describe('when a Sunday is called off', () => {
    const dec27 = ['2026-12-27'], both = ['2027-01-03', '2026-12-27']
    it.each([
      ['next Sunday', dec27, '2026-12-21T09:15', 'days:13 2027-01-03, not 2026-12-27'],
      ['tomorrow', dec27, '2026-12-26T12:00', 'days:8 2027-01-03, not 2026-12-27'],
      ['today, before the service', dec27, '2026-12-27T08:00', 'days:7 2027-01-03, not today 2026-12-27'],
      ['today, during what would have been the service', dec27, '2026-12-27T09:30', 'days:7 2027-01-03, not today 2026-12-27'],
      ['today, after it would have ended', dec27, '2026-12-27T10:30', 'days:7 2027-01-03'],
      ['two in a row', both, '2026-12-22T12:00', 'days:19 2027-01-10, not 2026-12-27'],
      ['two in a row, on the first', both, '2026-12-27T09:00', 'days:14 2027-01-10, not today 2026-12-27'],
      ['two in a row, after the first', both, '2026-12-27T12:00', 'days:14 2027-01-10, not 2027-01-03'],
      ['a later one: nothing to say yet', dec27, '2026-12-20T09:00', 'live 2026-12-20'],
      ['one that is past', ['2026-12-13'], '2026-12-19T12:00', 'tomorrow 2026-12-20'],
      ['a date that is no Sunday', ['2026-12-23'], '2026-12-21T12:00', 'days:6 2026-12-27'],
    ])('%s', (_name, off, local, expected) => expect(seen(austin(local), off)).toBe(expected))
  })

  describe('when there is a special service', () => {
    const eve = { date: '2026-12-24', start: '17:00', title: 'Eve' }, long = { ...eve, end: '18:30' }, short = { ...eve, end: '17:30' }
    it.each([
      ['after the Sunday before', eve, '2026-12-20T10:30', 'days:4 2026-12-24 Eve at 17:00'],
      ['but the Sunday before comes first', eve, '2026-12-20T08:59', 'today 2026-12-20'],
      ['and that Sunday’s service is on', eve, '2026-12-20T09:00', 'live 2026-12-20'],
      ['two days before', eve, '2026-12-22T23:59', 'days:2 2026-12-24 Eve at 17:00'],
      ['the day before', eve, '2026-12-23T00:00', 'tomorrow 2026-12-24 Eve at 17:00'],
      ['the day before, one minute to midnight', eve, '2026-12-23T23:59', 'tomorrow 2026-12-24 Eve at 17:00'],
      ['on the day, midnight', eve, '2026-12-24T00:00', 'today 2026-12-24 Eve at 17:00'],
      ['on the day, one minute before', eve, '2026-12-24T16:59', 'today 2026-12-24 Eve at 17:00'],
      ['when it begins', eve, '2026-12-24T17:00', 'live 2026-12-24 Eve at 17:00'],
      ['nobody said how long: it is on for an hour', eve, '2026-12-24T17:59', 'live 2026-12-24 Eve at 17:00'],
      ['nobody said how long: over after an hour', eve, '2026-12-24T18:00', 'days:3 2026-12-27'],
      ['until its end', long, '2026-12-24T18:29', 'live 2026-12-24 Eve at 17:00'],
      ['at its end', long, '2026-12-24T18:30', 'days:3 2026-12-27'],
      ['a short one, at its end', short, '2026-12-24T17:30', 'days:3 2026-12-27'],
      ['the day after', eve, '2026-12-25T07:00', 'days:2 2026-12-27'],
      ['a later one: the Sunday comes first', { ...eve, date: '2026-12-28' }, '2026-12-26T12:00', 'tomorrow 2026-12-27'],
      ['in summer time', { ...eve, date: '2027-03-26' }, '2027-03-26T17:00', 'live 2027-03-26 Eve at 17:00'],
    ])('%s', (_name, special, local, expected) => expect(seen(austin(local, local < '2027-03-14' ? -6 : -5), [], [special])).toBe(expected))

    const early = { date: '2026-12-27', start: '07:00', end: '08:00', title: 'Sunrise' }, evening = { date: '2026-12-27', start: '18:00', title: 'Carols' }
    it.each([
      ['the day before', '2026-12-26T12:00', 'tomorrow 2026-12-27 Sunrise at 07:00'],
      ['the early one is on', '2026-12-27T07:59', 'live 2026-12-27 Sunrise at 07:00'],
      ['then the Sunday service is next', '2026-12-27T08:00', 'today 2026-12-27'],
      ['that is on', '2026-12-27T10:29', 'live 2026-12-27'],
      ['then the evening', '2026-12-27T10:30', 'today 2026-12-27 Carols at 18:00'],
      ['the evening is on', '2026-12-27T18:30', 'live 2026-12-27 Carols at 18:00'],
      ['all are over', '2026-12-27T19:00', 'days:7 2027-01-03'],
    ])('on a Sunday, before and after its service: %s', (_name, local, expected) => expect(seen(austin(local), [], [evening, early])).toBe(expected))
    it('at the same hour as the Sunday service it is the Sunday service', () => {
      expect(seen(austin('2026-12-27T08:00'), [], [{ ...evening, start: '09:00' }])).toBe('today 2026-12-27')
    })

    it.each([
      ['the first', '2026-12-24T12:00', 'today 2026-12-24 Children at 15:00'],
      ['the first is on', '2026-12-24T15:59', 'live 2026-12-24 Children at 15:00'],
      ['the second', '2026-12-24T16:00', 'today 2026-12-24 Eve at 17:00'],
      ['none', '2026-12-24T18:00', 'days:3 2026-12-27'],
    ])('two on one day, in any order: %s', (_name, local, expected) => {
      const both = [eve, { ...eve, start: '15:00', title: 'Children' }]
      expect(seen(austin(local), [], both)).toBe(expected)
      expect(seen(austin(local), [], [...both].reverse())).toBe(expected)
    })

    const dec27 = ['2026-12-27'], watchNight = { date: '2026-12-31', start: '23:30', title: 'Watch Night' }
    it.each([
      ['in the week before', eve, '2026-12-21T09:15', 'days:3 2026-12-24 Eve at 17:00, not 2026-12-27'],
      ['it is on', eve, '2026-12-24T17:30', 'live 2026-12-24 Eve at 17:00, not 2026-12-27'],
      ['it is over', eve, '2026-12-24T18:00', 'days:10 2027-01-03, not 2026-12-27'],
      ['in the week after', watchNight, '2026-12-26T12:00', 'days:5 2026-12-31 Watch Night at 23:30, not 2026-12-27'],
      ['in the week after, on that Sunday', watchNight, '2026-12-27T09:00', 'days:4 2026-12-31 Watch Night at 23:30, not today 2026-12-27'],
      ['that very evening', evening, '2026-12-27T09:00', 'today 2026-12-27 Carols at 18:00, not today 2026-12-27'],
    ])('beside a Sunday that is called off: %s', (_name, special, local, expected) => expect(seen(austin(local), dec27, [special])).toBe(expected))

    it.each([
      ['2026-12-31T23:29', 'today 2026-12-31 Watch Night at 23:30'],
      ['2026-12-31T23:59', 'live 2026-12-31 Watch Night at 23:30'],
      ['2027-01-01T00:29', 'live 2026-12-31 Watch Night at 23:30'],
      ['2027-01-01T00:30', 'today 2027-01-01 New Year at 10:00'],
      ['2027-01-01T11:00', 'days:2 2027-01-03'],
    ])('over the year end, and past midnight: %s', (local, expected) => {
      expect(seen(austin(local), [], [watchNight, { date: '2027-01-01', start: '10:00', title: 'New Year' }])).toBe(expected)
    })
  })

  describe('a reader far away', () => {
    afterEach(() => { vi.unstubAllEnvs() })
    it.each([['Pacific/Kiritimati', -840], ['Asia/Tokyo', -540], ['Europe/London', 0], ['Pacific/Pago_Pago', 660]])('in %s sees the same answer', (tz, offset) => {
      vi.stubEnv('TZ', tz)
      expect(new Date('2026-12-20T00:00:00Z').getTimezoneOffset()).toBe(offset) // the stub works
      // Sunday 00:30 in Tokyo is still Saturday morning in Austin.
      expect(seen(new Date('2026-12-20T00:30:00+09:00'))).toBe('tomorrow 2026-12-20')
      // Monday 00:15 in Tokyo is Sunday 9:15 in Austin: the service is on.
      expect(seen(new Date('2026-12-21T00:15:00+09:00'))).toBe('live 2026-12-20')
      // Christmas morning in Tokyo, 8:30, is Christmas Eve in Austin, 17:30.
      const eve = [{ date: '2026-12-24', start: '17:00', title: 'Eve' }]
      expect(seen(new Date('2026-12-24T14:59:00+09:00'), [], eve)).toBe('tomorrow 2026-12-24 Eve at 17:00')
      expect(seen(new Date('2026-12-25T08:30:00+09:00'), [], eve)).toBe('live 2026-12-24 Eve at 17:00')
    })
  })
})
