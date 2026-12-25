import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createHead as createClientHead } from '@unhead/vue/client'
import { createMemoryHistory, createRouter } from 'vue-router'
import { addDays, icsPath, parseDate, type ChurchEvent } from '@/lib/calendar'

/*
 * Events that need a word beside them. Called off: in their place, crossed out, with "Cancelled".
 * Draft (unconfirmed) events: shown on the Calendar page with a "to be confirmed" label instead
 * of an "Add to calendar" link (no .ics file exists for them).
 * The real events.ts changes as Greg confirms things, so this file uses fixed fixtures.
 */
const confirmed: ChurchEvent = {
  id: 'confirmed-service',
  title: 'Confirmed Service',
  date: addDays(__BUILD_DATE__, 1),
  start: '09:00',
  end: '10:00',
}
const pencilled: ChurchEvent = {
  id: 'pencilled-meeting',
  title: 'Pencilled Meeting',
  date: addDays(__BUILD_DATE__, 2),
  start: '19:00',
  draft: true,
}

const weekly: ChurchEvent = {
  id: 'weekly-study',
  title: 'Weekly Study',
  date: addDays(__BUILD_DATE__, 3),
  start: '19:00',
  description: 'Bring a Bible.',
  repeat: { freq: 'weekly' },
  exceptions: [addDays(__BUILD_DATE__, 3)],
}
const calledOff: ChurchEvent = { id: 'called-off', title: 'Called Off Supper', date: addDays(__BUILD_DATE__, 4), start: '18:00', category: 'special', draft: true, cancelled: true }

vi.mock('@/content/events', () => ({ events: [confirmed, pencilled, weekly, calledOff] }))

// Imported after the mock is registered (vi.mock is hoisted, the fixtures are not used before).
const { routes } = await import('@/router/routes')
const { calendarPage } = await import('@/content/pages/calendar')
const { ui } = await import('@/content/ui')
const CalendarPage = (await import('@/pages/CalendarPage.vue')).default

const BUILD = parseDate(__BUILD_DATE__)
const makeRouter = () => createRouter({ history: createMemoryHistory(), routes })

describe('Calendar page — draft and cancelled events', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(BUILD.year, BUILD.month - 1, BUILD.day, 12))
  })
  afterEach(() => { vi.useRealTimers() })

  it('explains the open dot under the month', async () => {
    const router = makeRouter()
    await router.push('/calendar')
    const w = mount(CalendarPage, { global: { plugins: [router, createClientHead()] } })
    expect(w.find('.month__draft').text()).toBe(calendarPage.upcoming.draftLabel)
  })

  it('lists drafts without an "Add to calendar" link, marked as to be confirmed', async () => {
    const router = makeRouter()
    router.push('/calendar')
    await router.isReady()
    const w = mount(CalendarPage, { global: { plugins: [router, createClientHead()] } })
    await flushPromises()

    const items = w.findAll('.upcoming__item')
    const draft = items.find(i => i.find('h3').text().startsWith(pencilled.title))!
    const real = items.find(i => i.find('h3').text().startsWith(confirmed.title))!
    expect(draft).toBeTruthy()
    expect(real).toBeTruthy()

    expect(draft.find('a.upcoming__add').exists()).toBe(false)
    expect(draft.find('a[href$=".ics"]').exists()).toBe(false)
    expect(draft.find('.upcoming__draft').text()).toBe(calendarPage.upcoming.draftLabel)

    expect(real.find('a.upcoming__add').attributes('href')).toBe(icsPath(confirmed.id))
    expect(real.find('.upcoming__draft').exists()).toBe(false)

    // Still in the month grid.
    expect(w.find(`td[data-date="${pencilled.date}"]`).text()).toContain(pencilled.title)
  })

  it('crosses out a called-off date in its place, says so in words, and does not offer it', async () => {
    const router = makeRouter()
    router.push('/calendar')
    await router.isReady()
    const w = mount(CalendarPage, { global: { plugins: [router, createClientHead()] } })
    await flushPromises()

    const items = w.findAll('.upcoming__item')
    for (const e of [weekly, calledOff]) {
      const item = items.find(i => i.find('time').attributes('datetime') === e.date)!
      expect(item.find('h3').text().startsWith(`${e.title} ${ui.cancelled},`)).toBe(true)
      expect(item.find('h3 s').text()).toBe(e.title)
      expect(item.find('a').exists()).toBe(false)
      expect(item.text()).not.toContain(calendarPage.upcoming.draftLabel)

      const [year, month] = e.date.split('-').map(Number) as [number, number]
      if (year !== BUILD.year || month !== BUILD.month) await w.find(`button[aria-label="${calendarPage.month.nextLabel}"]`).trigger('click')
      const cell = w.find(`td[data-date="${e.date}"]`)
      expect(cell.find('s').text()).toBe(e.title)
      expect(cell.text()).toContain(ui.cancelled)
      const key = w.findAll('.month-key .is-off').find(li => li.text().includes(e.title))! // phones
      expect(key.text()).toContain(ui.cancelled)
    }
    // The first date that does take place introduces the event.
    const next = items.find(i => i.find('time').attributes('datetime') === addDays(weekly.date, 7))!
    expect(next.text()).toContain(weekly.description)
    expect(next.text()).not.toContain(ui.cancelled)
    expect(next.find('a.upcoming__add').exists()).toBe(true)
  })
})
