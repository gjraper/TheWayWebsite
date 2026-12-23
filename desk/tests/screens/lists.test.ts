import { describe, expect, it } from 'vitest'
import { docs } from '../../../src/content/schema'
import { filled, fresh, newOrder, untouched, type ListLike } from '../../src/lib/lists'
import { endAfter, lasts, lengthWords } from '../../src/lib/span'

const messages = docs.find(d => d.id === 'messages')!
const list = messages.fields[0] as ListLike

describe('how long something takes', () => {
  it('from start to end, or not known', () => {
    expect([lasts('09:00', '10:30'), lasts('09:00', '09:00'), lasts('10:00', '09:00'), lasts('09:00'), lasts('', '10:00')]).toEqual([90, undefined, undefined, undefined, undefined])
  })
  it('an end never goes past midnight', () => {
    expect([endAfter('11:00', 90), endAfter('22:29', 90), endAfter('22:30', 90)]).toEqual(['12:30', '23:59', undefined])
  })
  it('in words', () => {
    expect([30, 45, 60, 75, 90, 120, 150, 135].map(lengthWords)).toEqual(['half an hour', '45 minutes', 'an hour', 'an hour and 15 minutes', 'an hour and a half', '2 hours', '2 and a half hours', '2 hours and 15 minutes'])
  })
})

describe('items nobody has written in', () => {
  it('are known, whatever day they were made on', () => {
    const item = fresh(list)
    expect(item.date).toMatch(/^\d{4}-\d\d-\d\d$/)
    expect(untouched(list, { ...item, date: '2020-01-05' })).toBe(true)
    expect(untouched(list, { ...item, speaker: 'Someone' })).toBe(false)
    expect(filled(messages.fields, { messages: [item, { ...item, title: 'Yes' }] }, { messages: [] }).messages).toHaveLength(1)
  })
})

describe('a new order', () => {
  const was = ['A', 'B', 'C', 'D'].map(title => ({ title, date: '2026-12-20', speaker: title, url: title }))
  const moved = (order: string) => newOrder(list, was, [...order].map(t => was.find(w => w.title === t) ?? { title: t, date: '', speaker: 'New', url: 'New' })).filter(o => o.moved).map(o => o.name)
  it('marks what was moved, not what it passed', () => {
    expect([moved('DABC'), moved('BCDA'), moved('ABCD'), moved('ACD'), moved('AXBCD')]).toEqual([['D'], ['A'], [], [], []])
    expect(moved('DCBA')).toHaveLength(3)
  })
})
