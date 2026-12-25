import { existsSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import { createSSRApp } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { createHead, renderSSRHead } from '@unhead/vue/server'
import { createMemoryHistory, createRouter } from 'vue-router'
import { routes } from '@/router/routes'
import HomePage from '@/pages/HomePage.vue'
import { home } from '@/content/pages/home'
import { site } from '@/content/site'
import { churchData } from '@/lib/searchData'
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
