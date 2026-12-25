// Pure helpers for scripts/check-dist.mjs (and tests/checkDist.test.ts): no file system here.
import { createHash } from 'node:crypto'
import { parse } from 'parse5'

/** Script types that are data, never executed — so CSP script-src doesn't apply to them. */
const DATA_SCRIPT_TYPES = new Set(['application/ld+json', 'application/json'])

/**
 * Every element of a page, in order, as a browser reads it: [{ name, attrs, text, inPost }]. The checks look
 * at these and not at the raw HTML, so "<script>" or "NaN" in words that staff typed is only words.
 * `text` is the element's own text; `inPost`: inside the text of a blog post.
 */
export function elements(html) {
  const out = []
  const walk = (node, inPost) => {
    for (const child of (node.content ?? node).childNodes ?? []) {
      if (!child.tagName) continue
      const attrs = Object.fromEntries(child.attrs.map(a => [a.name, a.value]))
      const own = (child.content ?? child).childNodes
      out.push({ name: child.tagName, attrs, text: own.filter(n => n.nodeName === '#text').map(n => n.value).join(''), inPost })
      walk(child, inPost || /\bpost__text\b/.test(attrs.class ?? ''))
    }
  }
  // As without JavaScript: what is in a <noscript> counts too.
  walk(parse(html, { scriptingEnabled: false }), false)
  return out
}

/** Every inline, executable <script> body exactly as the browser hashes it for CSP: no `src`, and not data such as JSON-LD. */
export function inlineScripts(page) {
  return page.filter(e => e.name === 'script' && !('src' in e.attrs) && !DATA_SCRIPT_TYPES.has((e.attrs.type ?? '').trim().toLowerCase())).map(e => e.text)
}

/** CSP hash source for a script body, e.g. 'sha256-abc…=' (with the quotes). */
export function cspHash(body) {
  return `'sha256-${createHash('sha256').update(body, 'utf8').digest('base64')}'`
}

/** The Content-Security-Policy value of the catch-all `/(.*)` rule in vercel.json. */
export function cspFromVercel(vercel) {
  for (const rule of vercel.headers ?? []) {
    if (rule.source !== '/(.*)') continue
    const h = rule.headers.find(x => x.key.toLowerCase() === 'content-security-policy')
    if (h) return h.value
  }
  return null
}

/** Source list of one CSP directive (lower-cased name), or null if the directive is absent. */
export function cspDirective(csp, name) {
  for (const part of csp.split(';')) {
    const [directive, ...sources] = part.trim().split(/\s+/)
    if (directive && directive.toLowerCase() === name) return sources
  }
  return null
}

/** Inline event-handler attributes (onload=, onclick=…) on any element: CSP blocks them all. */
export function inlineHandlers(page) {
  return page.flatMap(({ name, attrs }) => Object.keys(attrs).filter(a => /^on[a-z]+$/.test(a)).map(attr => ({ attr, tag: `<${name} ${attr}="${attrs[attr]}">`.slice(0, 120) })))
}

/** Attributes that hold words or addresses. All the others are ours alone: sizes, styles, waypoints, dates. */
const WORDS = new Set(['alt', 'aria-label', 'content', 'href', 'src', 'srcset', 'title'])
const nan = s => s.match(/(?<![A-Za-z0-9_])NaN/g)?.length ?? 0

/**
 * Count "NaN" in a page, also when glued to a CSS unit (`NaNpx`, `NaNms`, `NaN%`), which is what a mangled
 * length looks like. `typed`: somebody wrote "NaN" in the words of the site, so only styles and the
 * attributes that never hold words are looked at.
 */
export function countNaN(page, typed = false) {
  let n = 0
  for (const { name, attrs, text } of page) {
    if (!typed || name === 'style') n += nan(text)
    for (const [key, value] of Object.entries(attrs)) if (!typed || !WORDS.has(key)) n += nan(value)
  }
  return n
}

/** Every <img> that lacks alt, width or height: [{ src, missing: ['alt', …] }]. */
export function incompleteImages(page) {
  return page.filter(e => e.name === 'img')
    .map(({ attrs }) => ({ src: attrs.src ?? '(no src)', missing: ['alt', 'width', 'height'].filter(n => !(n in attrs) || (n !== 'alt' && !attrs[n])) }))
    .filter(i => i.missing.length)
}

/** Files under /assets a page loads up front: scripts + module preloads, and stylesheets. */
export function pageAssets(page) {
  const js = new Set(), css = new Set()
  const add = (url) => { if (url?.startsWith('/assets/')) (/\.css$/.test(url) ? css : /\.js$/.test(url) ? js : new Set()).add(url) }
  for (const { attrs } of page.filter(e => e.name === 'script')) add(attrs.src)
  for (const { attrs } of page.filter(e => e.name === 'link')) if (/^(modulepreload|stylesheet|preload)$/i.test(attrs.rel ?? '')) add(attrs.href)
  return { js: [...js], css: [...css] }
}

/** Every local /images or /assets file named in a piece of CSS or in an attribute, without duplicates. */
export function localFiles(text) {
  return [...new Set([...text.matchAll(/(?<=^|["'(,\s])\/(?:images|assets)\/[^"'()\s,?#]+\.\w+/g)].map(m => m[0]))]
}

/** An address on our own site as a file: “/a%20b.jpg?x” → “/a b.jpg”. Nothing for any other address. */
function ownFile(url = '', origin = '') {
  const path = origin && url.startsWith(`${origin}/`) ? url.slice(origin.length) : url
  if (!/^\/(?!\/)/.test(path)) return []
  const file = path.replace(/[?#].*$/, '')
  try { return [decodeURIComponent(file)] } catch { return [file] }
}

/**
 * The same for a page: everything its elements load, wherever it is on our site, the picture for shared
 * links, and its styles; of what it links to only pictures and assets. Not what a post's text links to.
 */
export function pageFiles(page) {
  const canonical = page.find(e => e.name === 'link' && e.attrs.rel === 'canonical')?.attrs.href ?? ''
  const origin = /^https?:\/\/[^/]+/.exec(canonical)?.[0]
  return [...new Set(page.flatMap(({ name, attrs, text, inPost }) => [
    ...(name === 'a' ? [] : ownFile(attrs.src).concat(ownFile(attrs.poster), (attrs.srcset ?? '').split(',').flatMap(s => ownFile(s.trim().split(/\s+/)[0])))),
    ...(name === 'link' && attrs.rel !== 'canonical' ? ownFile(attrs.href) : []),
    ...(name === 'meta' && /^(og:image|twitter:image)$/.test(attrs.property ?? attrs.name ?? '') ? ownFile(attrs.content, origin) : []),
    ...['src', 'srcset', 'imagesrcset', 'poster', 'style', ...(inPost && name === 'a' ? [] : ['href'])].flatMap(a => localFiles(attrs[a] ?? '')),
    ...(name === 'style' ? localFiles(text) : []),
  ]))]
}

/** `path: '/…'` of every chapter in the source of src/content/chapters.ts, in order (the blog's too). */
export function chapterPaths(source) {
  return [...source.matchAll(/\bpath: '(\/[^']*)'/g)].map(m => m[1])
}

/** The posts named in blog/feed.xml, as paths: ['/blog/hope', …]. */
export const feedPosts = xml => [...xml.matchAll(/<entry>[\s\S]*?<link\b[^>]*href="[^"]*?(\/blog\/[^"]+)"/g)].map(m => m[1])

/** Church facts that were not filled into the words: ['{time}', …]. */
export const openTokens = html => html.match(/\{(?:time|times|end|early|address)\}/g) ?? []

/** The address a page gives itself for search engines; nothing for a page that asks to be left out (the 404 page). */
export function ownAddress(page) {
  const hidden = page.some(e => e.name === 'meta' && e.attrs.name === 'robots' && /\bnoindex\b/i.test(e.attrs.content ?? ''))
  return hidden ? undefined : page.find(e => e.name === 'link' && e.attrs.rel === 'canonical')?.attrs.href
}

/** sitemap.xml: the pages search engines should know. No dates: a build does not know when the words of a page last changed. */
export const sitemap = addresses => [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...addresses.map(a => `  <url><loc>${a.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</loc></url>`),
  '</urlset>',
  '',
].join('\n')

/** The addresses in a sitemap. */
export const sitemapAddresses = xml => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1].replace(/&lt;/g, '<').replace(/&amp;/g, '&'))

/** The file a route is pre-rendered to (vite-ssg `dirStyle: 'flat'`). */
export const routeFile = route => (route === '/' ? 'index.html' : `${route.slice(1)}.html`)

/** One line for each open question in src/content/data/to-confirm.json: where it is, and what to ask. */
export const openQuestions = list => list.map(({ at, question }) => `${at.join(' › ')}: ${question}`)

/** Addresses of other hosts that a page asks for by itself, without a click: scripts, styles, pictures, frames, preconnects. Links do not count, nor does the page's own address (canonical). */
export function foreignLoads(page) {
  return page.flatMap(({ name, attrs }) => {
    if (name === 'a' || name === 'area' || (name === 'link' && /\b(canonical|alternate)\b/.test(attrs.rel ?? ''))) return []
    return [attrs.src, attrs.href, attrs.data, attrs.poster, ...(attrs.srcset ?? '').split(',')].map(u => (u ?? '').trim()).filter(u => /^(https?:)?\/\//i.test(u))
  })
}

/**
 * What a script keeps in the browser besides the two entries named in the privacy note: the Motion choice
 * (localStorage, "tw-motion") and vue-router's place on a page (sessionStorage, "vue-router:scroll").
 * It knows those two by the exact way they are written; any other mention of the storage, of cookies, of a
 * database or of statistics is returned, whatever name it goes by afterwards.
 */
export function otherStorage(js) {
  const place = /([\w$]+)\s*=\s*[`'"]vue-router:scroll[`'"]/.exec(js)?.[1]
  const known = use => /^localStorage\.[gs]etItem\([`'"]tw-motion[`'"]/.test(use) || (place && use.startsWith(`sessionStorage[${place}]`))
  const kept = [...js.matchAll(/\b(?:local|session)Storage\b(?=([^\n]{0,40}))/g)].map(m => m[0] + m[1]).filter(use => !known(use)) // (looked at, not taken: the next one may stand right behind)
  const other = js.match(/document\.cookie|\bcookieStore\b|\bsendBeacon\b|\bindexedDB\b|\bserviceWorker\b|\bcaches\.open\b|_vercel\/(?:insights|speed-insights)/g) ?? []
  return [...kept, ...other]
}
