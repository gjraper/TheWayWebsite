import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextService } from '@/lib/nextService'

// Fixed here, so that a new service time on the site does not break the reckoning below.
vi.mock('@/content/site', () => ({ site: { service: { start24h: '09:00', end24h: '10:30' } } }))

/** "2026-12-20T08:59" in Austin, given its UTC offset then (-6 winter, -5 summer). */
const austin = (local: string, offset = -6) => new Date(`${local}:00${offset === -6 ? '-06:00' : '-05:00'}`)
const day = (d: Date) => d.toISOString().slice(0, 10)
const seen = (now: Date, off: string[] = []) => {
  const n = nextService(now, off)
  return `${n.state}${n.state === 'days' ? `:${n.days}` : ''} ${day(n.date)}${n.off ? `, not ${n.off.today ? 'today ' : ''}${day(n.off.date)}` : ''}`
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

  describe('a reader far away', () => {
    afterEach(() => { vi.unstubAllEnvs() })
    it.each([['Pacific/Kiritimati', -840], ['Asia/Tokyo', -540], ['Europe/London', 0], ['Pacific/Pago_Pago', 660]])('in %s sees the same answer', (tz, offset) => {
      vi.stubEnv('TZ', tz)
      expect(new Date('2026-12-20T00:00:00Z').getTimezoneOffset()).toBe(offset) // the stub works
      // Sunday 00:30 in Tokyo is still Saturday morning in Austin.
      expect(seen(new Date('2026-12-20T00:30:00+09:00'))).toBe('tomorrow 2026-12-20')
      // Monday 00:15 in Tokyo is Sunday 9:15 in Austin: the service is on.
      expect(seen(new Date('2026-12-21T00:15:00+09:00'))).toBe('live 2026-12-20')
    })
  })
})
