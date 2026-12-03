import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createSSRApp } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { flushPromises, mount } from '@vue/test-utils'
import { createHead as createClientHead } from '@unhead/vue/client'
import { createHead as createServerHead, renderSSRHead } from '@unhead/vue/server'
import { createMemoryHistory, createRouter } from 'vue-router'
import { addDays, icsPath, parseDate, type ChurchEvent } from '@/lib/calendar'

/*
 * Draft (unconfirmed) events: shown on the Calendar page with a "to be confirmed" label instead
 * of an "Add to calendar" link (no .ics file exists for them), and left out of the JSON-LD.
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

vi.mock('@/content/events', () => ({ events: [confirmed, pencilled] }))

// Imported after the mock is registered (vi.mock is hoisted, the fixtures are not used before).
const { routes } = await import('@/router/routes')
const { calendarPage } = await import('@/content/pages/calendar')
const CalendarPage = (await import('@/pages/CalendarPage.vue')).default

const BUILD = parseDate(__BUILD_DATE__)
const makeRouter = () => createRouter({ history: createMemoryHistory(), routes })

describe('Calendar page — draft events', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(BUILD.year, BUILD.month - 1, BUILD.day, 12))
  })
  afterEach(() => { vi.useRealTimers() })

  it('lists drafts without an "Add to calendar" link, marked as to be confirmed', async () => {
    const router = makeRouter()
    router.push('/calendar')
    await router.isReady()
    const w = mount(CalendarPage, { global: { plugins: [router, createClientHead()] } })
    await flushPromises()

    const items = w.findAll('.upcoming__item')
    const draft = items.find(i => i.find('h3').text() === pencilled.title)!
    const real = items.find(i => i.find('h3').text() === confirmed.title)!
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

  it('leaves drafts out of the Event JSON-LD', async () => {
    const router = makeRouter()
    const head = createServerHead()
    const app = createSSRApp(CalendarPage)
    app.use(router)
    app.use(head)
    router.push('/calendar')
    await router.isReady()
    await renderToString(app)
    const { headTags } = await renderSSRHead(head)
    const m = /<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/.exec(headTags)
    const data = JSON.parse(m![1]!) as { name: string }[]
    expect(data.map(e => e.name)).toEqual([confirmed.title])
  })
})
