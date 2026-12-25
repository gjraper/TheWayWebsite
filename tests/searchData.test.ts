import { existsSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import { createSSRApp } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { createHead, renderSSRHead } from '@unhead/vue/server'
import { createMemoryHistory, createRouter } from 'vue-router'
import { routes } from '@/router/routes'
import HomePage from '@/pages/HomePage.vue'
import { home } from '@/content/pages/home'
import { fullAddress, site } from '@/content/site'
import { calendarFiles, type ChurchEvent } from '@/lib/calendar'
import { churchData } from '@/lib/searchData'
import { eventsData } from '@/lib/searchEvents'
import { SITE_URL } from '@/composables/usePageMeta'

const origin = 'https://church.example'

describe('What search engines read about the church', () => {
  const [website, church] = churchData(origin, { description: 'Who we are', image: `${origin}/room.jpg` })['@graph'] as unknown as [Record<string, unknown>, Record<string, unknown>]

  it('names the website and the church, the one as the publisher of the other', () => {
    expect(website).toMatchObject({ '@type': 'WebSite', url: `${origin}/`, name: site.name, alternateName: [...site.otherNames, 'church.example'] })
    expect(church['@type']).toContain('Church')
    expect(church.alternateName).not.toContain(site.shortName) // another church in Austin has that name too
    expect(website!.publisher).toEqual({ '@id': church!['@id'] })
  })

  it('has the address and the Facebook page from the church facts', () => {
    expect(church.address).toMatchObject({ streetAddress: site.address.street, addressLocality: site.address.city, addressRegion: site.address.region, postalCode: site.address.postalCode })
    expect(church.sameAs).toEqual([site.social.facebook])
  })

  it('shows a logo that is really there', () => {
    expect(existsSync(`public${String(church.logo).slice(origin.length)}`)).toBe(true)
  })

  it('says nothing that nobody has told us', () => {
    // No telephone number, no e-mail address, no founder, no rating, no map pin, and no hours (closed at all other times?).
    for (const key of ['telephone', 'email', 'founder', 'aggregateRating', 'geo', 'hasMap', 'openingHours', 'openingHoursSpecification']) expect(church).not.toHaveProperty(key)
  })
})

describe('What search engines read about the services', () => {
  const at = { date: '2026-12-24', start: '17:00', location: fullAddress, category: 'special' as const }
  const events: ChurchEvent[] = [
    { ...at, id: 'eve', title: 'On Facebook as well', url: site.service.online.url },
    { ...at, id: 'picnic', title: 'Only there', start: '18:00', end: '19:00', location: 'Zilker Park' },
    { ...at, id: 'maybe', title: 'Not confirmed', draft: true },
  ]
  const [eve, picnic, ...rest] = eventsData(origin, events, '2026-12-24', 10)

  it('gives a streamed service both places, and any other only its own', () => {
    expect(rest).toEqual([])
    expect(eve).toMatchObject({ name: 'On Facebook as well', startDate: '2026-12-24T17:00:00-06:00', eventAttendanceMode: 'https://schema.org/MixedEventAttendanceMode' })
    expect(eve!.location).toMatchObject([{ '@type': 'Place', name: site.name }, { '@type': 'VirtualLocation', url: site.service.online.url }])
    expect(eve).not.toHaveProperty('endDate') // nobody knows it, so nobody is told one
    expect(picnic).toMatchObject({ endDate: '2026-12-24T19:00:00-06:00', eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode', location: { '@type': 'Place', name: 'Zilker Park' } })
  })

  it('puts the link to the stream into the calendar file too', () => {
    const files = calendarFiles(events, { feedName: 'x', dtstamp: '2026-12-01', cancelledLabel: 'x', url: `${origin}/calendar` })
    expect(files['eve.ics']).toContain(`URL:${site.service.online.url}`)
    expect(files['picnic.ics']).toContain(`URL:${origin}/calendar`)
  })
})

describe('Home, as search engines and screen readers get it', () => {
  async function render() {
    const router = createRouter({ history: createMemoryHistory(), routes }), head = createHead(), app = createSSRApp(HomePage)
    app.use(router).use(head)
    await router.push('/')
    const html = await renderToString(app)
    return { html, tags: (await renderSSRHead(head)).headTags }
  }

  it('says the full name once in its main heading, in words and not only as a drawing', async () => {
    const box = document.createElement('div')
    box.innerHTML = (await render()).html
    const h1 = box.querySelectorAll('h1')
    expect(h1).toHaveLength(1)
    h1[0]!.querySelectorAll('[aria-hidden="true"]').forEach(e => e.remove())
    expect(h1[0]!.textContent!.trim()).toBe(site.name)
    expect(h1[0]!.querySelector('svg, img')).toBeNull()
  })

  it('has the data in the finished page, and none of it in the scripts', async () => {
    expect((await render()).tags).not.toContain('ld+json')
    vi.stubEnv('SSR', true)
    const { tags } = await render()
    vi.unstubAllEnvs()
    const data = JSON.parse(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/.exec(tags)![1]!) as { '@graph': { '@id': string; description?: string; image?: string }[] }
    expect(data['@graph'].map(n => n['@id'])).toEqual([`${SITE_URL}/#website`, `${SITE_URL}/#church`])
    expect(data['@graph'][1]!.description).toBe(home.description)
    expect(data['@graph'][1]!.image).toMatch(/^https:\/\/.+\.jpg$/)
  })
})
