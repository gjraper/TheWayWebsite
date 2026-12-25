import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createHead } from '@unhead/vue/client'
import { createMemoryHistory, createRouter } from 'vue-router'
import { createSSRApp, defineComponent, type Component } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { SHAPES } from '@/light/shapes'
import { routes } from '@/router/routes'
import HomePage from '@/pages/HomePage.vue'
import VisitPage from '@/pages/VisitPage.vue'
import WatchPage from '@/pages/WatchPage.vue'
import CalendarPage from '@/pages/CalendarPage.vue'
import CalendarNext from '@/components/CalendarNext.vue'
import FacebookEmbed from '@/components/FacebookEmbed.vue'
import JoinUs from '@/components/JoinUs.vue'
import ServiceTime from '@/components/ServiceTime.vue'
import { chapters, neighbours } from '@/content/chapters'
import { about } from '@/content/pages/about'
import { home, joinUs } from '@/content/pages/home'
import { visit } from '@/content/pages/visit'
import { watch } from '@/content/pages/watch'
import { sermons } from '@/content/sermons'
import { sisterChurches } from '@/content/sisterChurches'
import { fullAddress, site } from '@/content/site'
import { ui } from '@/content/ui'
import type { SpecialService } from '@/lib/calendar'

// Tests look for content, roles and structure, not class names: the design may change under them.
async function mountPage(component: Component, path = '/') {
  const router = createRouter({ history: createMemoryHistory(), routes })
  router.push(path)
  await router.isReady()
  const w = mount(component, { global: { plugins: [router, createHead()] } })
  await flushPromises()
  return w
}
/** Text as it is read: runs of white space count as one space. */
const read = (w: { text(): string }) => w.text().replace(/\s+/g, ' ')
const Routed = defineComponent({ template: '<main><RouterView /></main>' })

describe.each([...chapters.map(c => [c.id, c.path] as const), ['not found', '/nowhere'] as const])('%s: every page', (id, path) => {
  it('has one focusable h1 and headings that never skip a level', async () => {
    const w = await mountPage(Routed, path)
    const h1 = w.findAll('h1')
    expect(h1).toHaveLength(1)
    expect(h1[0]!.attributes()).toMatchObject({ id: 'page-title', tabindex: '-1' })
    let last = 0
    for (const h of w.findAll('h1, h2, h3, h4, h5, h6')) {
      const level = Number(h.element.tagName[1])
      expect(level, `${h.element.tagName} “${h.text()}” after h${last}`).toBeLessThanOrEqual(last + 1)
      last = level
    }
  })

  it('has unique ids, described photographs and working aria references', async () => {
    const w = await mountPage(Routed, path)
    const ids = w.findAll('[id]').map(e => e.attributes('id')!)
    expect(ids.filter((x, i) => ids.indexOf(x) !== i)).toEqual([])
    for (const img of w.findAll('img')) for (const a of ['alt', 'width', 'height']) expect(img.attributes(a), a).toBeDefined()
    for (const el of w.findAll('[aria-labelledby], [aria-describedby], [aria-controls]')) {
      for (const a of ['aria-labelledby', 'aria-describedby', 'aria-controls']) {
        for (const ref of el.attributes(a)?.split(' ') ?? []) expect(ids, `${a}="${ref}"`).toContain(ref)
      }
    }
  })

  it('gives the line a readable route: well-formed waypoints, hidden from screen readers', async () => {
    const w = await mountPage(Routed, path)
    const shape = Object.keys(SHAPES).join('|')
    const spot = new RegExp(`^-?\\d+(\\.\\d+)?(,-?\\d+(\\.\\d+)?)?( (loop|own|pen|(${shape})(:\\d(\\.\\d+)?)?))*$`)
    const ways = w.findAll('[data-way]')
    for (const el of ways) {
      expect(el.attributes('data-way')).toMatch(spot)
      if (el.attributes('data-way-s') !== undefined) expect(el.attributes('data-way-s')).toMatch(spot)
      expect(el.element.closest('[aria-hidden="true"]'), el.html().slice(0, 120)).not.toBeNull()
    }
    // the pen belongs to the footer's logo, which every page shares
    expect(ways.filter(e => e.attributes('data-way')!.includes('pen'))).toHaveLength(0)
    // a shape stands once on a page, on wide screens and on narrow ones: one cross, and no two notes alike (DESIGN.md §4)
    for (const narrow of [false, true]) {
      const drawn = ways.flatMap(e => ((narrow && e.attributes('data-way-s')) || e.attributes('data-way')!).match(new RegExp(`\\b(${shape})\\b`, 'g')) ?? [])
      expect(new Set(drawn).size, drawn.join(' ')).toBe(drawn.length)
    }
  })

  it.runIf(id !== 'home' && id !== 'not found')('ends with the way to the next chapter', async () => {
    const w = await mountPage(Routed, path)
    const next = neighbours(path).next ?? chapters[0]!
    const last = w.findAll('a').at(-1)!
    expect(last.attributes('href')).toBe(next.path)
    expect(read(last)).toContain(next.id === 'home' ? ui.nav.welcome : next.title)
  })
})

describe('Home', () => {
  it('says the facts first: time, address, and both ways in, before the first section', async () => {
    const w = await mountPage(HomePage)
    const hero = w.find('header')
    expect(read(hero)).toContain(site.service.timeWords)
    expect(read(hero)).toContain(fullAddress)
    const hrefs = hero.findAll('a').map(a => a.attributes('href'))
    expect(hrefs).toEqual(expect.arrayContaining(['/visit', site.address.mapsUrl, site.service.online.url]))
  })
  it('keeps every sentence of the heart section', async () => {
    const text = read(await mountPage(HomePage))
    for (const s of [home.heart.heading, ...home.heart.verses, home.heart.quote, home.gather.intro]) expect(text).toContain(s)
  })
  it('#services links to Plan Your Visit', async () => {
    const w = await mountPage(HomePage)
    const link = w.findAll('#services a').find(a => a.text().includes(home.gather.visitLink.label))
    expect(link?.attributes('href')).toBe('/visit')
  })
  it('Join Us links to the map and to Plan Your Visit', async () => {
    const w = await mountPage(JoinUs)
    const href = (label: string) => w.findAll('a').find(a => a.text().startsWith(label))?.attributes('href')
    expect(href(joinUs.cta)).toBe(site.address.mapsUrl)
    expect(href(joinUs.visitLink.label)).toBe('/visit')
  })
})

const sundaysOff = vi.hoisted(() => [] as string[])
vi.mock('@/content/sundaysOff', () => ({ sundaysOff }))
const specialServices = vi.hoisted(() => [] as SpecialService[])
vi.mock('@/content/specialServices', () => ({ specialServices }))
describe('Next service line', () => {
  afterEach(() => { vi.useRealTimers(); sundaysOff.length = 0; specialServices.length = 0 })
  it.each([
    ['2026-12-21T15:00:00Z', `${ui.service.inDays.replace('{n}', '6')}: Sunday, December 27, ${site.service.timeShort}`],
    ['2026-12-26T18:00:00Z', ui.service.tomorrow],
    ['2026-12-27T00:01:00-06:00', ui.service.today],
    [`2026-12-27T${site.service.start24h}:00-06:00`, ui.service.live],
  ])('at %s', async (now, words) => {
    vi.useFakeTimers({ now: new Date(now) })
    const w = mount(ServiceTime)
    await w.vm.$nextTick()
    expect(read(w)).toContain(words)
    w.unmount()
  })

  it.each([
    ['2026-12-21T15:00:00Z', ui.service.off],
    ['2026-12-27T09:30:00-06:00', ui.service.offToday],
  ])('says first that a Sunday is called off (at %s), large on the Calendar too', async (now, words) => {
    sundaysOff.push('2026-12-27')
    vi.useFakeTimers({ now: new Date(now) })
    for (const component of [ServiceTime, CalendarNext]) {
      const w = mount(component)
      await w.vm.$nextTick()
      expect(read(w)).toMatch(/Sunday, January 3/)
      expect(read(w).indexOf(words.replace('{date}', 'December 27'))).toBe(0) // before the great "3", which belongs to January 3
      w.unmount()
    }
    // Staff's own heading there is “Join Us This Sunday”.
    expect(read(await mountPage(JoinUs))).toContain(words.replace('{date}', 'December 27'))
  })

  it.each([
    ['2026-12-21T09:00:00-06:00', 'In 3 days: Christmas Eve Service, 5pm'],
    ['2026-12-23T16:00:00-06:00', 'Tomorrow at 5pm: Christmas Eve Service'],
    ['2026-12-24T10:00:00-06:00', 'Today at 5pm: Christmas Eve Service'],
    ['2026-12-24T17:30:00-06:00', ui.service.live],
  ])('names a special service that comes before the Sunday (at %s), on Home and large on the Calendar', async (now, words) => {
    specialServices.push({ date: '2026-12-24', start: '17:00', title: 'Christmas Eve Service' })
    vi.useFakeTimers({ now: new Date(now), toFake: ['Date'] })
    const home = await mountPage(HomePage), calendar = await mountPage(CalendarPage, '/calendar')
    expect(read(home.find('header'))).toContain(`${ui.service.label} ${words}`)
    expect(read(calendar.find('header'))).toMatch(/24 ?Next service ?Thursday, December 24/)
    expect(read(calendar.find('header')).endsWith(words)).toBe(true)
    home.unmount()
    calendar.unmount()
  })
  it('prints the name of a special service as it was typed, and only once the day is known', async () => {
    specialServices.push({ date: '2026-12-24', start: '17:30', title: 'Carols $& {time}' })
    vi.useFakeTimers({ now: new Date('2026-12-24T10:00:00-06:00'), toFake: ['Date'] })
    expect(await renderToString(createSSRApp(ServiceTime))).toContain(site.service.timeLabel)
    const w = mount(ServiceTime)
    expect(read(w)).toContain(site.service.timeLabel) // as the server's
    await w.vm.$nextTick()
    expect(read(w)).toContain('Today at 5:30pm: Carols $& {time}')
    w.unmount()
  })
})

describe('Plan Your Visit', () => {
  afterEach(() => { vi.unstubAllGlobals() })
  it('shows every section, step and note from content', async () => {
    const text = read(await mountPage(VisitPage, '/visit'))
    expect(text).toContain(visit.intro)
    for (const s of [visit.whenWhere, visit.firstSunday, visit.online, visit.faq]) expect(text).toContain(s.heading)
    for (const s of [visit.wear, visit.parking, visit.kids, visit.accessibility, visit.online]) {
      // A note without words (accessibility, until somebody has tried the entrance) is not there at all: no heading alone.
      expect(text.includes(s.heading), s.heading).toBe(s.verses.length > 0)
      for (const v of s.verses) expect(text).toContain(v)
    }
    for (const s of visit.firstSunday.steps) expect(text).toContain(s.text)
  })
  it('lists the first-Sunday steps in order, each with its own time', async () => {
    const w = await mountPage(VisitPage, '/visit')
    const steps = w.findAll('#first-sunday li')
    expect(steps.map(s => s.find('h3').text())).toEqual(visit.firstSunday.steps.map(s => s.title))
    visit.firstSunday.steps.forEach((s, i) => { if (s.time) expect(read(steps[i]!)).toContain(s.time) })
  })
  describe('as the reader comes to them', () => {
    // As much of a browser as this needs: a screen 768 px high, and an observer that calls when a step comes into its field or leaves it.
    const SCREEN = window.innerHeight, STEP = 460
    async function morning() {
      let scroll = 0
      const watching: { call: IntersectionObserverCallback; from: number; to: number; inside: Map<Element, boolean> }[] = []
      vi.stubGlobal('IntersectionObserver', class {
        field
        constructor(call: IntersectionObserverCallback, { rootMargin = '0%' } = {}) {
          const m = rootMargin.split(' ').map(v => (parseFloat(v) / 100) * SCREEN)
          watching.push(this.field = { call, from: -m[0]!, to: SCREEN + (m[2] ?? m[0]!), inside: new Map() })
        }
        observe(el: Element) { this.field.inside.set(el, false) }
        disconnect() {}
      })
      const w = await mountPage(VisitPage, '/visit')
      const steps = w.findAll('#first-sunday li')
      const waits = (i: number) => steps[i]!.classes('is-ahead')
      const place = (i: number) => 1000 + i * STEP - scroll
      // (a step that still waits stands 2rem below its place)
      steps.forEach((s, i) => { s.element.getBoundingClientRect = () => new DOMRect(0, place(i) + (waits(i) ? 32 : 0), 300, STEP) })
      const goTo = async (y: number) => {
        scroll = y
        for (const { call, from, to, inside } of watching) {
          const news = [...inside].flatMap(([target, was]) => {
            const { top, bottom } = target.getBoundingClientRect(), isIntersecting = top <= to && bottom >= from
            inside.set(target, isIntersecting)
            return was === isIntersecting ? [] : [{ target, isIntersecting } as IntersectionObserverEntry]
          })
          if (news.length) call(news, {} as IntersectionObserver)
        }
        await w.vm.$nextTick()
      }
      return { w, steps, waits, place, goTo }
    }
    it.each([5, 12, 40, 1500])('shows every step by the time it is read, at %i px a frame', async (speed) => {
      const { steps, waits, place, goTo } = await morning()
      const end = 1000 + steps.length * STEP
      for (let y = 500; y < end; y += speed) {
        await goTo(y)
        steps.forEach((_, i) => { if (place(i) < SCREEN * 0.4) expect(waits(i), `step ${i} at ${place(i)} on the way down`).toBe(false) })
      }
      for (let y = end; y > 500; y -= speed) {
        await goTo(y)
        steps.forEach((_, i) => { if (place(i) < SCREEN * 0.4) expect(waits(i), `step ${i} at ${place(i)} on the way up`).toBe(false) })
      }
      await goTo(0)
      expect(steps.every((_, i) => waits(i))).toBe(true)
    })
    it('shows all that is on the screen to whoever jumps, and lets the others come to it', async () => {
      const { w, steps, waits, goTo } = await morning()
      const seen = () => steps.filter((_, i) => !waits(i)).length
      const rest = async () => { window.dispatchEvent(new Event('scrollend')); await new Promise(r => setTimeout(r, 130)); await w.vm.$nextTick() }
      const aside = () => w.get('#first-sunday .clock').classes('is-aside')
      await rest()
      expect(seen()).toBe(0)
      await goTo(1200) // steps 0 and 1 at -200 and 260, the next at 720
      window.dispatchEvent(new Event('wheel'))
      await rest()
      expect([seen(), aside()]).toEqual([2, false])
      await goTo(1210)
      await rest() // no wheel, no finger: the space bar, a search
      expect([seen(), aside()]).toEqual([3, true])
      await goTo(1700)
      expect([seen(), aside()]).toEqual([3, false])
    })
  })
  it('uses native details/summary for the questions', async () => {
    const w = await mountPage(VisitPage, '/visit')
    const items = w.findAll('details')
    expect(items.map(i => i.find('summary').text())).toEqual(visit.faq.items.map(i => i.q))
    visit.faq.items.forEach((q, i) => expect(read(items[i]!)).toContain(q.a))
  })
  it('links to directions, the calendar file and Watch & Listen', async () => {
    const hrefs = (await mountPage(VisitPage, '/visit')).findAll('a').map(a => a.attributes('href'))
    expect(hrefs).toEqual(expect.arrayContaining([site.address.mapsUrl, site.calendarFile, visit.online.link.to]))
  })
})

describe('About Us', () => {
  it('keeps the beliefs, the five truths and the story word for word, in order', async () => {
    const text = read(await mountPage(Routed, '/about'))
    for (const s of [...about.beliefs.verses, about.beliefs.closing, about.story.opening, about.story.quote, ...about.story.pastor]) expect(text).toContain(s)
    let from = 0
    for (const s of [about.beliefs.verses[0]!, ...about.beliefs.truths, about.beliefs.closing, about.story.opening, about.story.quote, ...about.story.pastor]) {
      const at = text.indexOf(s, from)
      expect(at, `“${s.slice(0, 40)}” in its place`).toBeGreaterThanOrEqual(0)
      from = at + s.length
    }
  })
})

describe('Sister Churches', () => {
  it('names every congregation, in its own language, with its links', async () => {
    const w = await mountPage(Routed, '/sister-churches')
    const text = read(w)
    const hrefs = w.findAll('a').map(a => a.attributes('href'))
    for (const c of sisterChurches) {
      expect(text).toContain(c.name)
      expect(text).toContain(c.service)
      if (c.facebookUrl) expect(hrefs).toContain(c.facebookUrl)
      if (c.lang) expect(w.findAll(`[lang="${c.lang}"]`).some(e => read(e).includes(c.service))).toBe(true)
    }
  })
})

describe('Watch & Listen', () => {
  it('gives the live invitation and every recent message with its link', async () => {
    const w = await mountPage(WatchPage, '/watch')
    const text = read(w)
    expect(text).toContain(watch.live.text)
    for (const s of sermons) {
      expect(text).toContain(s.title)
      expect(w.findAll(`a[href="${s.url}"]`).some(a => a.text().includes(s.title))).toBe(true)
    }
    expect(w.find(`a[href="${watch.messages.allVideos.href}"]`).exists()).toBe(true)
    expect(w.findAll('ol, ul').filter(l => !l.findAll('li').length), 'a list with nothing in it').toEqual([])
  })
  it('formats sermon dates the same in every timezone', async () => {
    const w = await mountPage(WatchPage, '/watch')
    const said = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', year: 'numeric', month: 'long', day: 'numeric' })
    expect(w.findAll('time').map(t => [t.attributes('datetime'), t.text()])).toEqual(sermons.map(s => [s.date, said(s.date)]))
  })
})

describe('FacebookEmbed (click-to-load facade)', () => {
  const props = {
    pageUrl: site.social.facebook,
    note: watch.facebook.note,
    button: watch.facebook.button,
    iframeTitle: watch.facebook.iframeTitle,
    fallbackLabel: watch.facebook.fallbackLabel,
  }

  it('loads nothing from Facebook until the button is clicked', async () => {
    const w = mount(FacebookEmbed, { props })
    await flushPromises()
    expect(w.find('iframe').exists()).toBe(false)
    expect(w.text()).toContain(watch.facebook.note)
    expect(w.find('a').attributes('href')).toBe(site.social.facebook)

    await w.find('button').trigger('click')
    await flushPromises()
    const iframe = w.find('iframe')
    expect(iframe.exists()).toBe(true)
    expect(iframe.attributes('title')).toBe(watch.facebook.iframeTitle)
    expect(iframe.attributes('loading')).toBe('lazy')
    const src = new URL(iframe.attributes('src')!)
    expect(src.origin + src.pathname).toBe('https://www.facebook.com/plugins/page.php')
    expect(src.searchParams.get('href')).toBe(site.social.facebook)
    expect(src.searchParams.get('tabs')).toBe('timeline')
    expect(w.find('button').exists()).toBe(false)
  })
})
