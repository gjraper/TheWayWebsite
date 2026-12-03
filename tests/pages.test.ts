import { describe, expect, it } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createHead } from '@unhead/vue/client'
import { createMemoryHistory, createRouter } from 'vue-router'
import type { Component } from 'vue'
import { routes } from '@/router/routes'
import VisitPage from '@/pages/VisitPage.vue'
import WatchPage from '@/pages/WatchPage.vue'
import HomePage from '@/pages/HomePage.vue'
import JoinUs from '@/components/JoinUs.vue'
import FacebookEmbed from '@/components/FacebookEmbed.vue'
import { visit } from '@/content/pages/visit'
import { watch } from '@/content/pages/watch'
import { home, joinUs } from '@/content/pages/home'
import { sermons } from '@/content/sermons'
import { site } from '@/content/site'

async function mountPage(component: Component, path = '/') {
  const router = createRouter({ history: createMemoryHistory(), routes })
  router.push(path)
  await router.isReady()
  const w = mount(component, { global: { plugins: [router, createHead()] } })
  await flushPromises()
  return w
}

describe('Plan Your Visit page', () => {
  it('renders one focusable h1 and every section from content', async () => {
    const w = await mountPage(VisitPage, '/visit')
    const h1s = w.findAll('h1')
    expect(h1s).toHaveLength(1)
    expect(h1s[0]!.attributes('tabindex')).toBe('-1')
    const text = w.text()
    for (const s of [visit.whenWhere, visit.firstSunday, visit.online, visit.faq, visit.wear, visit.parking, visit.kids, visit.accessibility]) {
      expect(text).toContain(s.heading)
    }
  })

  it('lists the first-Sunday steps in order with their times', async () => {
    const w = await mountPage(VisitPage, '/visit')
    const steps = w.findAll('.timeline__step')
    expect(steps.map(s => s.find('h3').text())).toEqual(visit.firstSunday.steps.map(s => s.title))
    expect(steps[0]!.find('.timeline__time').text()).toBe(visit.firstSunday.steps[0]!.time)
  })

  it('uses native details/summary for the FAQ', async () => {
    const w = await mountPage(VisitPage, '/visit')
    const items = w.findAll('details')
    expect(items).toHaveLength(visit.faq.items.length)
    expect(items[0]!.find('summary').text()).toBe(visit.faq.items[0]!.q)
  })

  it('links to directions, the calendar file and Watch & Listen', async () => {
    const w = await mountPage(VisitPage, '/visit')
    const hrefs = w.findAll('a').map(a => a.attributes('href'))
    expect(hrefs).toContain(site.address.mapsUrl)
    expect(hrefs).toContain(site.calendarFile)
    expect(hrefs).toContain(visit.online.link.to)
  })
})

describe('Watch & Listen page', () => {
  it('renders the live invitation and every recent message', async () => {
    const w = await mountPage(WatchPage, '/watch')
    expect(w.findAll('h1')).toHaveLength(1)
    expect(w.text()).toContain(watch.live.text)
    const items = w.findAll('.messages__item')
    expect(items).toHaveLength(sermons.length)
    expect(items[0]!.text()).toContain(sermons[0]!.title)
    expect(items[0]!.find('a').attributes('href')).toBe(sermons[0]!.url)
    expect(w.find('a[href="' + watch.messages.allVideos.href + '"]').exists()).toBe(true)
  })

  it('formats sermon dates the same in every timezone', async () => {
    const w = await mountPage(WatchPage, '/watch')
    const time = w.find('.messages__item time')
    expect(time.attributes('datetime')).toBe('2026-11-29')
    expect(time.text()).toBe('November 29, 2026')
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

describe('links to Plan Your Visit', () => {
  it('Home’s Gather section links to /visit', async () => {
    const w = await mountPage(HomePage, '/')
    const link = w.findAll('#services a').find(a => a.text().includes(home.gather.visitLink.label))
    expect(link?.attributes('href')).toBe('/visit')
  })

  it('Join Us links to /visit', async () => {
    const w = await mountPage(JoinUs, '/')
    const link = w.findAll('a').find(a => a.text() === joinUs.visitLink.label)
    expect(link?.attributes('href')).toBe('/visit')
  })
})
