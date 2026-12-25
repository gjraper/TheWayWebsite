import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { flushPromises, mount } from '@vue/test-utils'
import { createHead as createClientHead } from '@unhead/vue/client'
import { createHead as createServerHead, renderSSRHead } from '@unhead/vue/server'
import { createSSRApp, defineComponent, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { createMemoryHistory, createRouter, RouterView, useRoute } from 'vue-router'
import { afterAll, describe, expect, it, vi } from 'vitest'
import { postHtml } from '@/lib/postHtml'
import { atomFeed, blogPlugin, readPosts } from '../vite/blogPlugin'
import { heard } from './heard'

/*
 * The blog with the test posts in tests/fixtures/blog. This site has none of its own to begin with,
 * so here the two things that vite.config.ts and the plugin decide are put in by hand.
 */
const DIR = 'tests/fixtures/blog'
vi.hoisted(() => { (globalThis as Record<string, unknown>).__BLOG__ = true })
vi.mock('virtual:blog', async () => {
  const { readPosts } = await import('../vite/blogPlugin')
  const { postHtml } = await import('@/lib/postHtml')
  const posts = readPosts('tests/fixtures/blog', '2026-12-21')
  return {
    posts: posts.map(({ body: _body, ...facts }) => facts),
    texts: Object.fromEntries(posts.map(p => [p.slug, async () => ({ default: postHtml(p.body) })])),
  }
})
const { chapters, chapterIndex, neighbours } = await import('@/content/chapters')
const { routes } = await import('@/router/routes')
const { widestWord } = await import('@/content/blog')
const { blogWords } = await import('@/content/pages/blog')

const posts = readPosts(DIR, '2026-12-21')
const makeRouter = () => createRouter({ history: createMemoryHistory(), routes })
/** As App.vue does it: a new page for every address. */
const Site = defineComponent({ setup: () => { const route = useRoute(); return () => h('main', h(RouterView, { key: route.path })) } })
async function open(path: string) {
  const router = makeRouter()
  await router.push(path)
  const w = mount(Site, { global: { plugins: [router, createClientHead()] } })
  await flushPromises()
  return { w, router }
}

describe('reading the posts', () => {
  it('puts the newest first and keeps a post back until its day', () => {
    expect(posts.map(p => p.slug)).toEqual(['every-kind-of-text', 'a-very-long-title', 'tall-picture'])
    expect(readPosts(DIR, '2098-12-31').map(p => p.slug)).not.toContain('not-yet')
    expect(readPosts(DIR, '2099-01-01')[0]!.slug).toBe('not-yet')
    expect(readPosts(DIR, '2026-12-07').map(p => p.slug)).toEqual(['a-very-long-title', 'tall-picture'])
  })
  it('finds none in an empty or missing folder', () => {
    expect(readPosts('src/content/no-such-folder', '2026-12-21')).toEqual([])
  })

  const dir = mkdtempSync(join(tmpdir(), 'blog-'))
  afterAll(() => rmSync(dir, { recursive: true }))
  it('stops the build at a file that breaks the rules, and names it', () => {
    cpSync(join(DIR, 'tall-picture.json'), join(dir, 'tall-picture.json'))
    writeFileSync(join(dir, 'Bad Name.json'), JSON.stringify({ title: 'x', date: '2026-02-30' }))
    expect(() => readPosts(dir, '2026-12-21')).toThrow(/Bad Name\.json[\s\S]*date: Please choose a date\.[\s\S]*file name/)
  })
  it('refuses a post called “index” and says why: it would stand where the blog is', () => {
    rmSync(join(dir, 'Bad Name.json'), { force: true })
    cpSync(join(DIR, 'tall-picture.json'), join(dir, 'index.json'))
    expect(() => readPosts(dir, '2026-12-21')).toThrow(/index\.json\s+A post cannot be called “index”/)
  })
})

describe('the plugin', () => {
  const load = (p: ReturnType<typeof blogPlugin>, id: string) => (p.load as (id: string) => string | undefined)(id)
  const plugin = blogPlugin({ posts, dir: DIR, title: 'Test blog', origin: '' })
  it('keeps every text apart from the list, in a chunk of its own', () => {
    const list = load(plugin, '\0virtual:blog')!
    for (const p of posts) {
      expect(list).toContain(`import("virtual:blog/${p.slug}/text")`)
      expect(load(plugin, `\0virtual:blog/${p.slug}/text`)).toBe(`export default ${JSON.stringify(postHtml(p.body))}`)
    }
    expect(list).not.toContain('only here to fill the page')
  })
  it('writes no feed without a post', () => {
    const emitFile = vi.fn()
    const none = blogPlugin({ posts: [], dir: 'src/content/no-such-folder', title: '', origin: '' })
    ;(none.generateBundle as () => void).call({ emitFile } as never)
    expect(emitFile).not.toHaveBeenCalled()
  })
})

describe('the Atom feed', () => {
  const feed = atomFeed({ posts, title: 'Tom & Test', origin: 'https://www.example.org' })
  const xml = new DOMParser().parseFromString(feed, 'text/xml')
  it('has every post with its address, date and author', () => {
    const entries = Array.from(xml.querySelectorAll('entry'))
    expect(entries.map(e => e.querySelector('link')!.getAttribute('href'))).toEqual(posts.map(p => `https://www.example.org/blog/${p.slug}`))
    expect(entries.map(e => e.querySelector('published')!.textContent)).toEqual(posts.map(p => `${p.date}T09:00:00-06:00`))
    expect(entries.every(e => e.querySelector('author name')!.textContent === 'Test Editor')).toBe(true)
    expect(feed).toContain('<title>Tom &amp; Test</title>')
  })
  it('gives full addresses to links in the text and leaves out the note for screen readers', () => {
    expect(feed).toContain('href=&quot;https://www.example.org/visit&quot;')
    expect(feed).not.toContain('visually-hidden')
  })
  it('knows a post by the same id whatever the domain', () => {
    const ids = (s: string) => s.match(/<id>.*?<\/id>/g)
    expect(ids(atomFeed({ posts, title: '', origin: '' }))).toEqual(ids(feed))
    expect(new Set(ids(feed)).size).toBe(posts.length + 1)
    for (const id of ids(feed)!) expect(id).toMatch(/^<id>urn:uuid:[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}<\/id>$/)
  })
})

describe('once there is a post', () => {
  it('the blog is a chapter after Watch & Listen, and a post belongs to it', () => {
    expect(chapters.map(c => c.id)).toEqual(['home', 'visit', 'about', 'calendar', 'watch', 'blog', 'sister-churches'])
    expect(chapters.map(c => c.numeral)).toEqual(['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'])
    expect(chapterIndex('/blog/tall-picture')).toBe(chapterIndex('/blog'))
    expect(neighbours('/blog/tall-picture').next?.id).toBe('sister-churches')
  })

  it.each(['/blog', ...posts.map(p => `/blog/${p.slug}`)])('%s: one h1, no skipped headings, described photographs, and the way on', async (path) => {
    const { w } = await open(path)
    expect(w.findAll('h1').map(e => e.attributes('id'))).toEqual(['page-title'])
    let last = 0
    for (const e of w.findAll('h1, h2, h3')) {
      const level = Number(e.element.tagName[1])
      expect(level).toBeLessThanOrEqual(last + 1)
      last = level
    }
    for (const img of w.findAll('img')) for (const a of ['alt', 'width', 'height']) expect(img.attributes(a)).toBeTruthy()
    for (const e of w.findAll('[data-way]')) expect(e.element.closest('[aria-hidden="true"]')).not.toBeNull()
    expect(w.findAll('a').at(-1)!.attributes('href')).toBe('/sister-churches')
  })

  it('lists every post, newest first, each with its date', async () => {
    const { w } = await open('/blog')
    expect(w.findAll('h2 a, h3 a').map(a => [a.attributes('href'), heard(a.element)])).toEqual(posts.map(p => [`/blog/${p.slug}`, p.title]))
    expect(w.findAll('time').map(t => t.attributes('datetime'))).toEqual(posts.map(p => p.date))
  })

  it('a post leads to the one before it, and the oldest back to the list', async () => {
    const { w, router } = await open('/blog/every-kind-of-text')
    expect(w.find('.post__text').html()).toContain('<strong>bold words</strong>')
    await w.findAll('a').find(a => a.text().includes(blogWords.next))!.trigger('click')
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/blog/a-very-long-title'))
    await flushPromises()
    expect(w.find('h1').text()).toBe(posts[1]!.title)
    expect(w.find('.post__text').html()).not.toContain('bold words')
    const oldest = (await open('/blog/tall-picture')).w
    expect(oldest.text()).not.toContain(blogWords.next)
    expect(oldest.findAll('a').some(a => a.attributes('href') === '/blog' && a.text().includes(blogWords.all))).toBe(true)
  })

  it('a link in the text to one of our pages turns the page', async () => {
    const { w, router } = await open('/blog/every-kind-of-text')
    await w.find('.post__text a[href="/visit"]').trigger('click')
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/visit'))
  })

  it.each(['/blog/no-such-post', '/blog/not-yet', '/blog/constructor'])('%s is not found, at its own address', async (path) => {
    const { router } = await open(path)
    expect(router.currentRoute.value.name).toBe('not-found')
    expect(router.currentRoute.value.path).toBe(path)
  })

  it('tells search engines and shared links what it is', async () => {
    const router = makeRouter()
    const head = createServerHead()
    await router.push('/blog/every-kind-of-text')
    await renderToString(createSSRApp(Site).use(router).use(head))
    const { headTags } = await renderSSRHead(head)
    expect(headTags).toContain('<meta property="og:type" content="article">')
    expect(headTags).not.toContain('content="website"')
    expect(headTags).toContain('<meta property="article:published_time" content="2026-12-14">')
    expect(headTags).toContain('href="/blog/feed.xml"')
    const data = JSON.parse(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/.exec(headTags)![1]!)
    expect(data).toMatchObject({ '@type': 'BlogPosting', headline: 'Every kind of text', datePublished: '2026-12-14', author: { name: 'Test Editor' } })
  })
})

it('measures a title by its widest word, not by its length', () => {
  expect(widestWord('We gave thanks')).toBeCloseTo(widestWord('thanks'))
  expect(widestWord('Commemoration')).toBeGreaterThan(widestWord('Thanksgiving!'))
  expect(widestWord('THANKS')).toBeGreaterThan(widestWord('Thanks'))
})
