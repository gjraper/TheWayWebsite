import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import {
  chapterPaths, countNaN, cspDirective, cspFromVercel, cspHash, elements, feedPosts, foreignLoads, incompleteImages,
  inlineHandlers, inlineScripts, localFiles, openQuestions, openTokens, otherStorage, ownAddress, pageAssets, pageFiles, routeFile, sitemap, sitemapAddresses,
} from '../scripts/lib/dist-html.mjs'
import { chapters } from '@/content/chapters'

describe('dist HTML checks (scripts/check-dist.mjs)', () => {
  const html = [
    '<head><script>!function(){a()}()</script>',
    '<script type="module" async crossorigin src="/assets/app.js"></script>',
    '<script type="application/ld+json" data-hid="x">{"@type":"Event"}</script>',
    '<script type="module">import("/x.js")</script></head>',
  ].join('')

  it('extracts only inline, executable scripts, byte for byte', () => {
    expect(inlineScripts(elements(html))).toEqual(['!function(){a()}()', 'import("/x.js")'])
  })

  it('hashes like the browser does (sha256, base64, quoted)', () => {
    const expected = createHash('sha256').update('!function(){a()}()').digest('base64')
    expect(cspHash('!function(){a()}()')).toBe(`'sha256-${expected}'`)
  })

  it('reads the CSP from the catch-all vercel.json rule and splits directives', () => {
    const csp = cspFromVercel({
      headers: [
        { source: '/assets/(.*)', headers: [{ key: 'Cache-Control', value: 'x' }] },
        { source: '/(.*)', headers: [{ key: 'Content-Security-Policy', value: "default-src 'self'; script-src 'self' 'sha256-abc='" }] },
      ],
    })
    expect(csp).not.toBeNull()
    expect(cspDirective(csp!, 'script-src')).toEqual(["'self'", "'sha256-abc='"])
    expect(cspDirective(csp!, 'frame-src')).toBeNull()
  })

  it('finds inline event handlers in tags but not in script text or prose', () => {
    const page = '<link rel="preload" href="/a.css" as="style" onload="this.rel=\'stylesheet\'">' +
      '<p>Come on=time</p><script>x.onclick=1</script><img src="a.png" alt="" ONERROR="x()">'
    expect(inlineHandlers(elements(page)).map(h => h.attr.toLowerCase())).toEqual(['onload', 'onerror'])
  })

  it('finds NaN on its own and glued to a CSS unit', () => {
    const count = (html: string, typed?: boolean) => countNaN(elements(html), typed)
    expect(count('<p>Sunday NaN</p>')).toBe(1)
    expect(count('<style>a{width:NaNpx;margin:NaNrem;transition:NaNms;top:-NaN%}</style>')).toBe(4)
    expect(count('<p>banana Nancy</p>')).toBe(0)
    // Once somebody has typed it, words no longer count, but a broken style, size or waypoint still does.
    expect(count('<p title="NaN">Sunday NaN</p>', true)).toBe(0)
    expect(count('<style>a{top:NaNpx}</style><img alt="NaN" width="NaN"><i style="--i:NaN" data-way="NaN"></i>', true)).toBe(4)
  })

  it('finds what a page fetches from other companies by itself, but not links or its own address', () => {
    const page = '<a href="https://www.facebook.com/x">f</a><link rel="canonical" href="https://a.example/"><img src="/a.jpg" srcset="/a.jpg 1x, https://b.example/b.jpg 2x">' +
      '<script src="//c.example/c.js"></script><iframe src="https://d.example/"></iframe><link rel="preconnect" href="https://e.example">'
    expect(foreignLoads(elements(page))).toEqual(['https://b.example/b.jpg 2x', '//c.example/c.js', 'https://d.example/', 'https://e.example'])
  })

  it('knows the two things the site keeps in the browser, and finds anything else', () => {
    const router = 'const bl=`vue-router:scroll`;function a(){return JSON.parse(sessionStorage[bl])}function b(){sessionStorage[bl]=JSON.stringify(x)}'
    expect(otherStorage(`${router}try{localStorage.setItem(\`tw-motion\`,e)}catch{}`)).toEqual([])
    expect(otherStorage('try{t=localStorage.getItem("tw-motion")}catch(t){}')).toEqual([])
    for (const js of [
      'localStorage.setItem("visits",n)', 'localStorage?.setItem("tw-motion",n)', 'const s=localStorage;s.setItem("a",1)', 'window.localStorage.visits=1',
      'sessionStorage.setItem("a",1)', `${router}sessionStorage[bx]=1`, 'sessionStorage[bl]=1', 'document.cookie="a=1"', 'await cookieStore.set("a","1")',
      'localStorage.setItem("tw-motion",e),localStorage.setItem("visits",n)', // right behind a known one
      'navigator.sendBeacon("/x")', 'indexedDB.open("a")', 'navigator.serviceWorker.register("/sw.js")', 'caches.open("a")', 'import("/_vercel/insights/script.js")',
    ]) expect(otherStorage(js), js).toHaveLength(1)
  })

  it('finds images without alt, width or height (an empty alt is a decision, not a mistake)', () => {
    const page = '<img src="/a.jpg" alt="A > B" width="4" height="3"><img alt="" src=/b.jpg width=1 height=1>' +
      '<img src="/c.jpg" width="4"><img src="/d.jpg" alt="x" width="" height="3">'
    expect(incompleteImages(elements(page))).toEqual([{ src: '/c.jpg', missing: ['alt', 'height'] }, { src: '/d.jpg', missing: ['width'] }])
  })

  it('lists what a page loads up front, once each', () => {
    const page = '<link rel="preload" as="style" href="/assets/a.css"><link rel="modulepreload" crossorigin href="/assets/b.js">' +
      '<link rel="icon" href="/assets/i.png"><script type="module" src="/assets/app.js"></script><link rel="stylesheet" href="/assets/a.css">'
    expect(pageAssets(elements(page))).toEqual({ js: ['/assets/app.js', '/assets/b.js'], css: ['/assets/a.css'] })
  })

  it('finds local files in src, srcset and url(), but not other links', () => {
    const page = '<img src="/images/a.jpg" srcset="/images/a-1.avif 640w, /images/a-2.avif 960w"><a href="/about">' +
      '<style>a{mask:url(/images/art/b.webp)}b{mask:url("/images/art/b.webp")}</style><a href="https://x.org/images/no.jpg">'
    expect(pageFiles(elements(page))).toEqual(['/images/a.jpg', '/images/a-1.avif', '/images/a-2.avif', '/images/art/b.webp'])
    expect(pageFiles(elements('<a href="/images/c.pdf">x</a><i style="background:url(/images/d.webp)"></i>'))).toEqual(['/images/c.pdf', '/images/d.webp'])
    expect(pageFiles(elements('<link rel="canonical" href="https://www.example.org/visit"><link rel="icon" href="/favicon.ico?v=2"><meta property="og:image" content="https://www.example.org/images/share%20me.jpg"><img src="/a.webp"><img src="https://other.org/b.jpg"><img src="//other.org/c.jpg"><a href="/visit">x</a>')))
      .toEqual(['/favicon.ico', '/images/share me.jpg', '/a.webp'])
    expect(localFiles('a{mask:url(/images/e.webp)}')).toEqual(['/images/e.webp'])
  })

  // Each of these once stopped the website from being published, for everybody (typed as a browser gets it).
  it.each([
    ['a link to a picture that is not there', '<div class="post__text"><p>Look at <a href="/images/none.webp">the photo</a>, or type /images/none.webp</p></div>'],
    ['<script> in a title', '<meta property="og:title" content="Hi <script>"><title>Hi <script></title><h1>Hi &lt;script&gt; onload=x</h1><p title="<b onclick=1>">.</p>'],
    ['<img> in the description of a photograph', '<img src="/a.webp" alt="<img> of a tree" width="4" height="3">'],
    ['NaN in a sentence', '<p>We ate NaN bread.</p>'],
  ])('leaves typed words alone: %s', (_name, html) => {
    const page = elements(`<!doctype html><html><head></head><body>${html}</body></html>`)
    expect([inlineScripts(page), inlineHandlers(page), incompleteImages(page), pageFiles(page).filter(f => f !== '/a.webp'), countNaN(page, true)]).toEqual([[], [], [], [], 0])
  })

  it('still finds the real thing beside typed words, in <noscript> and <template> too', () => {
    const page = elements('<p title="<script>">&lt;script&gt;</p><script>bad()</script><noscript><img src="/images/x.jpg" alt="a"></noscript><template><a onclick="y()">z</a></template>')
    expect(inlineScripts(page)).toEqual(['bad()'])
    expect(incompleteImages(page)).toEqual([{ src: '/images/x.jpg', missing: ['width', 'height'] }])
    expect(pageFiles(page)).toEqual(['/images/x.jpg'])
    expect(inlineHandlers(page)).toEqual([{ attr: 'onclick', tag: '<a onclick="y()">' }])
  })

  it('reads the same chapter paths as the site does', () => {
    // The blog's path is in the source, but there is no such chapter until there is a post.
    const paths = chapterPaths(readFileSync('src/content/chapters.ts', 'utf8'))
    expect(paths).toContain('/blog')
    expect(paths.filter(p => p !== '/blog')).toEqual(chapters.filter(c => c.id !== 'blog').map(c => c.path))
    expect([routeFile('/'), routeFile('/sister-churches')]).toEqual(['index.html', 'sister-churches.html'])
  })

  it('reads the posts named in the feed, with or without the site’s address', () => {
    const entry = (href: string) => `<entry><title>x</title><link rel="alternate" type="text/html" href="${href}"/></entry>`
    expect(feedPosts(`<feed><link rel="alternate" href="/blog"/>${entry('/blog/one')}${entry('https://www.example.org/blog/two')}</feed>`)).toEqual(['/blog/one', '/blog/two'])
  })

  it('knows which address a page gives itself, and leaves out a page that does not want to be found', () => {
    const link = '<link rel="canonical" href="https://church.example/visit">'
    expect(ownAddress(elements(`<head>${link}<meta name="robots" content="max-image-preview:large"></head>`))).toBe('https://church.example/visit')
    expect(ownAddress(elements(`<head>${link}<meta name="robots" content="noindex"></head>`))).toBeUndefined()
    expect(ownAddress(elements('<head><title>No address yet</title></head>'))).toBeUndefined()
  })

  it('writes a sitemap that gives back the same addresses, also with an ampersand in one', () => {
    const addresses = ['https://church.example/', 'https://church.example/blog/hope?a=1&b=2']
    const xml = sitemap(addresses)
    expect(xml).toMatch(/^<\?xml version="1.0" encoding="UTF-8"\?>\n<urlset xmlns="http:\/\/www.sitemaps.org\/schemas\/sitemap\/0.9">/)
    expect(xml).toContain('a=1&amp;b=2')
    expect(sitemapAddresses(xml)).toEqual(addresses)
  })

  it('finds church facts that were not filled in, and nothing else in braces', () => {
    expect(openTokens('<p>Arrive {early}. We begin at {time}, {address}.</p><style>a{end:0}b{color:red}</style>')).toEqual(['{early}', '{time}', '{address}'])
  })

  it('lists what the church still has to confirm: where it is and what to ask', () => {
    expect(openQuestions([{ at: ['visit', 'parking'], question: 'Where do visitors park?' }])).toEqual(['visit › parking: Where do visitors park?'])
  })
})
