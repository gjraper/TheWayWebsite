import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createSSRApp, nextTick } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { mount, flushPromises } from '@vue/test-utils'
import { createHead as createClientHead } from '@unhead/vue/client'
import { createHead as createServerHead, renderSSRHead } from '@unhead/vue/server'
import { createMemoryHistory, createRouter } from 'vue-router'
import { routes } from '@/router/routes'
import CalendarPage from '@/pages/CalendarPage.vue'
import { calendarPage } from '@/content/pages/calendar'
import { events } from '@/content/events'
import { site } from '@/content/site'
import { addMonths, formatMonth, icsPath, parseDate, upcoming } from '@/lib/calendar'

// A calendar of our own, so that a change to the real one never breaks these tests.
vi.mock('@/content/data/events.json', () => import('./fixtures/words/events.json'))
vi.mock('@/content/data/church.json', () => import('./fixtures/words/church.json'))
vi.mock('@/content/specialServices', () => ({ specialServices: [] }))

const BUILD = parseDate(__BUILD_DATE__)
const buildMonth = formatMonth(BUILD.year, BUILD.month)
/** A visitor whose clock is far from the build date (mid-day, so no timezone edge). */
const VISITOR_NOW = new Date(2030, 5, 15, 12, 0, 0) // 15 June 2030, local time

function makeRouter() {
  return createRouter({ history: createMemoryHistory(), routes })
}

async function mountCalendar() {
  const router = makeRouter()
  router.push('/calendar')
  await router.isReady()
  const w = mount(CalendarPage, { global: { plugins: [router, createClientHead()] } })
  await flushPromises()
  return w
}

async function renderServer() {
  vi.stubEnv('SSR', true) // the data for search engines is only written into the finished page
  const router = makeRouter()
  const head = createServerHead()
  const app = createSSRApp(CalendarPage)
  app.use(router)
  app.use(head)
  router.push('/calendar')
  await router.isReady()
  const html = await renderToString(app)
  const { headTags } = await renderSSRHead(head)
  vi.unstubAllEnvs()
  return { html, headTags }
}

describe('Calendar page (client)', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(BUILD.year, BUILD.month - 1, BUILD.day, 12))
  })
  afterEach(() => { vi.useRealTimers() })

  it('renders one focusable h1, the intro and a fixed six-week month table', async () => {
    const w = await mountCalendar()
    const h1s = w.findAll('h1')
    expect(h1s).toHaveLength(1)
    expect(h1s[0]!.attributes('tabindex')).toBe('-1')
    expect(w.text()).toContain(calendarPage.intro)
    const table = w.find('table')
    expect(table.attributes('aria-labelledby')).toBe('month-heading')
    expect(w.find('#month-heading').text()).toBe(buildMonth)
    expect(table.findAll('thead th[scope="col"]').map(th => th.text())).toEqual([...calendarPage.weekdays.short])
    expect(table.findAll('tbody tr')).toHaveLength(6)
    for (const tr of table.findAll('tbody tr')) expect(tr.findAll('td')).toHaveLength(7)
  })

  it('prints Sundays in red and marks today', async () => {
    const w = await mountCalendar()
    const rows = w.findAll('tbody tr')
    for (const tr of rows) {
      const sunday = tr.findAll('td')[0]!
      if (!sunday.classes('is-outside')) expect(sunday.classes()).toContain('is-red')
    }
    // A weekday with no special event is not red.
    const plain = w.findAll('tbody td:not(.is-outside)').find(td => {
      const d = td.attributes('data-date')!
      return new Date(`${d}T12:00:00Z`).getUTCDay() === 2
    })!
    expect(plain.classes()).not.toContain('is-red')
    const today = w.find('td[aria-current="date"]')
    expect(today.attributes('data-date')).toBe(__BUILD_DATE__)
  })

  it('prints special days in red (Christmas Eve 2026)', async () => {
    const w = await mountCalendar()
    // Navigate to December 2026 from wherever the build month is.
    const target = 2026 * 12 + 11
    let current = BUILD.year * 12 + BUILD.month - 1
    while (current !== target) {
      await w.find(`button[aria-label="${current < target ? calendarPage.month.nextLabel : calendarPage.month.prevLabel}"]`).trigger('click')
      current += current < target ? 1 : -1
    }
    const cell = w.find('td[data-date="2026-12-24"]')
    expect(cell.classes()).toContain('is-red') // a Thursday, red because it is special
    expect(cell.text()).toContain('Christmas Eve Service')
  })

  it('turns the month with the previous / next / today buttons', async () => {
    const w = await mountCalendar()
    const next = addMonths(BUILD.year, BUILD.month, 1)
    const prev = addMonths(BUILD.year, BUILD.month, -1)
    await w.find(`button[aria-label="${calendarPage.month.nextLabel}"]`).trigger('click')
    expect(w.find('#month-heading').text()).toBe(formatMonth(next.year, next.month))
    expect(w.findAll('tbody tr')).toHaveLength(6)
    await w.find(`button[aria-label="${calendarPage.month.prevLabel}"]`).trigger('click')
    await w.find(`button[aria-label="${calendarPage.month.prevLabel}"]`).trigger('click')
    expect(w.find('#month-heading').text()).toBe(formatMonth(prev.year, prev.month))
    const todayButton = w.findAll('button').find(b => b.text() === calendarPage.month.todayLabel)!
    await todayButton.trigger('click')
    expect(w.find('#month-heading').text()).toBe(buildMonth)
  })

  it('plays the turn of the month only after the reader turns it', async () => {
    const w = await mountCalendar()
    expect(w.find('.month__bar').classes()).not.toContain('is-turned')
    expect(w.find('table').classes()).not.toContain('month-grid--ripple')
    expect(w.find('.month__title--leaving').exists()).toBe(false)
    // "Today" while this month is already showing changes nothing.
    await w.findAll('button').find(b => b.text() === calendarPage.month.todayLabel)!.trigger('click')
    expect(w.find('.month__bar').classes()).not.toContain('is-turned')

    await w.find(`button[aria-label="${calendarPage.month.nextLabel}"]`).trigger('click')
    expect(w.find('.month__bar').classes()).toContain('is-turned')
    expect(w.find('table').classes()).toContain('month-grid--ripple')
    const leaving = w.find('.month__title--leaving')
    expect(leaving.text()).toBe(buildMonth)
    expect(leaving.attributes('aria-hidden')).toBe('true')
    await leaving.trigger('animationend')
    expect(w.find('.month__title--leaving').exists()).toBe(false)
  })

  it('says inside the day which events are not confirmed, in words as well as by the open dot', async () => {
    const w = await mountCalendar()
    for (const li of w.findAll('.month-grid__event')) {
      expect(li.text().includes(calendarPage.upcoming.draftLabel)).toBe(li.classes('is-draft'))
    }
  })

  it('names the next service from the reader’s clock', async () => {
    const w = await mountCalendar()
    const next = w.find('.next')
    expect(next.text()).toMatch(/Sunday, [A-Z][a-z]+ \d+/)
    expect(next.find('.next__day').text()).toMatch(/^\d{1,2}$/)
  })

  it('lists upcoming occurrences with an "Add to calendar" link to the event file', async () => {
    const w = await mountCalendar()
    const items = w.findAll('.upcoming__item')
    const expected = upcoming(events, __BUILD_DATE__, 10)
    expect(items).toHaveLength(expected.length)
    const sunday = items.find(i => i.find('h3').text() === 'Sunday Worship')!
    expect(sunday).toBeTruthy()
    expect(sunday.text()).toContain('9:00 – 10:30 am')
    const add = sunday.find('a.upcoming__add')
    expect(add.attributes('href')).toBe(icsPath('sunday-worship'))
    expect(add.text()).toContain(calendarPage.upcoming.addLabel)
  })

  it('offers the https feed, and a webcal:// link once mounted', async () => {
    const w = await mountCalendar()
    const hrefs = w.findAll('a').map(a => a.attributes('href'))
    expect(hrefs).toContain('/calendar/all.ics')
    expect(hrefs.some(h => h?.startsWith('webcal://') && h.endsWith('/calendar/all.ics'))).toBe(true)
    expect(w.text()).toContain(calendarPage.timezoneNote)
  })
})

describe('Calendar page (server render + hydration)', () => {
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks() })

  it('renders the build month on the server, whatever the clock says', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(VISITOR_NOW)
    const { html } = await renderServer()
    const text = html.replace(/<[^>]+>/g, '') // the month's words are split into spans
    expect(text).toContain(buildMonth)
    expect(text).not.toContain('June 2030')
    expect(html).toContain(`data-date="${__BUILD_DATE__}"`)
    expect(html).not.toContain('webcal://')
    expect(html).toContain('href="/calendar/all.ics"')
    // The server doesn't know the reader's day, so the next service is only "Sundays at 9am".
    expect(text).toContain(site.service.timeLabel)
  })

  it('adds valid Event JSON-LD for at most 10 upcoming occurrences', async () => {
    const { headTags } = await renderServer()
    const m = /<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/.exec(headTags)
    expect(m).toBeTruthy()
    const data = JSON.parse(m![1]!) as Array<Record<string, any>> // eslint-disable-line @typescript-eslint/no-explicit-any -- parsed JSON
    expect(Array.isArray(data)).toBe(true)
    expect(data.length).toBeGreaterThan(0)
    expect(data.length).toBeLessThanOrEqual(10)
    const sunday = data.find(e => e.name === 'Sunday Worship')!
    expect(sunday['@type']).toBe('Event')
    expect(sunday['@context']).toBe('https://schema.org')
    expect(sunday.startDate).toMatch(/^\d{4}-\d{2}-\d{2}T09:00:00-0[56]:00$/)
    expect(sunday.endDate).toMatch(/T10:30:00-0[56]:00$/)
    // In the building and on Facebook Live, so both are given.
    expect(sunday.eventAttendanceMode).toBe('https://schema.org/MixedEventAttendanceMode')
    expect(sunday.eventStatus).toBe('https://schema.org/EventScheduled')
    expect(sunday.location[1]).toEqual({ '@type': 'VirtualLocation', url: site.service.online.url })
    expect(sunday.location[0].address).toMatchObject({ '@type': 'PostalAddress', streetAddress: '11010 Georgian Dr', postalCode: '78753' })
  })

  it('hydrates without mismatches, then switches to the visitor’s month', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(VISITOR_NOW)
    const { html } = await renderServer()

    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.appendChild(container)

    const router = makeRouter()
    const app = createSSRApp(CalendarPage)
    app.use(router)
    app.use(createClientHead())
    router.push('/calendar')
    await router.isReady()
    app.mount(container)
    await nextTick()
    await nextTick()

    const messages = [...warn.mock.calls, ...error.mock.calls].map(c => c.map(String).join(' '))
    expect(messages.filter(m => /hydrat|mismatch/i.test(m))).toEqual([])
    expect(container.querySelector('#month-heading')?.textContent).toBe('June 2030')
    expect(container.querySelector('a[href^="webcal://"]')).not.toBeNull()
    app.unmount()
    container.remove()
  })
})
