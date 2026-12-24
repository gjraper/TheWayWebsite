import { expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import WatchMessages from '@/components/WatchMessages.vue'
import { sermons } from '@/content/sermons'

// The church's own list may be empty, or change any Sunday: these two are made up.
vi.mock('@/content/data/messages.json', () => import('./fixtures/words/messages.json'))

it('shows every message with its date, speaker, reading and a link that says which one it opens', () => {
  const items = mount(WatchMessages).findAll('li')
  expect(sermons).toHaveLength(2)
  expect(items.map(i => i.find('h3').text())).toEqual(sermons.map(s => s.title))
  expect(items.map(i => [i.find('time').attributes('datetime'), i.find('time').text()])).toEqual([['2026-11-29', 'November 29, 2026'], ['2026-03-01', 'March 1, 2026']])
  sermons.forEach((s, n) => {
    expect(items[n]!.text()).toContain(s.speaker)
    expect(items[n]!.text().includes('Reading')).toBe(!!s.scripture)
    expect(items[n]!.find(`a[href="${s.url}"]`).text()).toContain(s.title)
  })
})
