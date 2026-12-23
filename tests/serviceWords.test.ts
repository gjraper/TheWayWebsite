import { describe, expect, it } from 'vitest'
import { serviceWords, shortTime, spokenTime } from '@/lib/serviceWords'

describe('every phrase about the service, from its start and end', () => {
  it('says 9:00 to 10:30 exactly as the site always has', () => {
    expect(serviceWords('09:00', '10:30')).toEqual({
      time: '9:00 AM', timeLabel: 'Sundays at 9am', timeShort: '9am', timeWords: 'Sundays · nine o’clock in the morning',
      shortLabel: 'Sundays · 9am', endShort: '10:30am', earlyShort: '8:45am', today: 'This morning at 9am', durationMinutes: 90,
    })
  })

  it.each([
    ['08:15', '8:15am', 'a quarter past eight in the morning'],
    ['10:30', '10:30am', 'half past ten in the morning'],
    ['10:45', '10:45am', 'a quarter to eleven in the morning'],
    ['11:10', '11:10am', '11:10 in the morning'],
    ['12:00', '12pm', 'noon'],
    ['12:30', '12:30pm', 'half past twelve in the afternoon'],
    ['12:45', '12:45pm', 'a quarter to one in the afternoon'],
    ['17:00', '5pm', 'five o’clock in the evening'],
    ['18:00', '6pm', 'six o’clock in the evening'],
    ['23:45', '11:45pm', 'a quarter to twelve in the evening'],
  ])('%s → %s, %s', (time, short, spoken) => {
    expect(shortTime(time)).toBe(short)
    expect(spokenTime(time)).toBe(spoken)
  })

  it.each([['10:30', '10:15am'], ['09:10', '8:55am'], ['13:00', '12:45pm'], ['12:05', '11:50am'], ['00:10', '12am'], ['00:15', '12am']])('to a service at %s, arrive at %s', (start, early) => {
    expect(serviceWords(start, '23:59').earlyShort).toBe(early)
  })

  it.each([
    ['10:30', '12:00', 'This morning at 10:30am', 90],
    ['12:00', '13:15', 'Today at 12pm', 75],
    ['14:00', '15:00', 'This afternoon at 2pm', 60],
    ['18:00', '19:30', 'This evening at 6pm', 90],
  ])('on the day itself, %s–%s: “%s”', (start, end, today, minutes) => {
    expect(serviceWords(start, end)).toMatchObject({ today, durationMinutes: minutes })
  })
})
