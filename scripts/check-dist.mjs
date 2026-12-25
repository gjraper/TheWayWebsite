// Post-build checks on dist/ (run by `npm run check` after the build; `npm run check:dist` alone).
// Each check is a named entry in CHECKS returning { errors, warnings, notes }; any error → exit 1.
// Add a check by appending to CHECKS. Budgets are the ones in docs/ARCHITECTURE.md §6.
// Never rewrite vercel.json here: Vercel reads it from the repo.
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'
import {
  chapterPaths, countNaN, cspDirective, cspFromVercel, cspHash, elements, feedPosts, foreignLoads, incompleteImages,
  inlineHandlers, inlineScripts, localFiles, openQuestions, openTokens, ownAddress, pageAssets, pageFiles, routeFile, sitemapAddresses,
} from './lib/dist-html.mjs'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const DIST = join(ROOT, 'dist')
const VERCEL = join(ROOT, 'vercel.json')
const CONTENT = join(ROOT, 'src/content')

/** Gzip budgets in KB (1 KB = 1024 bytes). */
const BUDGET = { sharedJs: 60, light: 12, turn: 2, land: 5, room: 1.5, css: 25 }
const kb = bytes => bytes / 1024
/** A file that is missing weighs nothing here: another check names it. */
const gz = url => (existsSync(join(DIST, url)) ? kb(gzipSync(readFileSync(join(DIST, url)), { level: 9 }).length) : 0)
const sum = urls => urls.reduce((n, u) => n + gz(u), 0)
const budget = (label, size, max) => {
  const text = `${label}: ${size.toFixed(2)} KB gzip (budget ${max})`
  return size > max ? { errors: [text] } : { notes: [text] }
}
const merge = results => Object.fromEntries(['errors', 'warnings', 'notes'].map(k => [k, results.flatMap(r => r[k] ?? [])]))

/** Did somebody write "NaN" in the words of the site or in a post? Then it is no sign of a broken number. */
function typedNaN() {
  const dirs = [join(CONTENT, 'data'), process.env.BLOG_DIR ? resolve(ROOT, process.env.BLOG_DIR) : join(CONTENT, 'blog')]
  return dirs.filter(d => existsSync(d)).some(d => readdirSync(d).some(f => f.endsWith('.json') && readFileSync(join(d, f), 'utf8').includes('NaN')))
}

/** Every .html file under dist/: its contents, and its elements as a browser reads them. */
function htmlFiles(dir = DIST) {
  const out = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name)
    if (entry.isDirectory()) out.push(...htmlFiles(p))
    else if (entry.name.endsWith('.html')) {
      const html = readFileSync(p, 'utf8')
      out.push({ file: relative(DIST, p), html, page: elements(html) })
    }
  }
  return out.sort((a, b) => a.file.localeCompare(b.file))
}

const CHECKS = [
  {
    name: 'CSP hashes for inline scripts',
    run({ pages, csp }) {
      const errors = []
      const notes = []
      if (!csp) return { errors: ['vercel.json has no Content-Security-Policy on the "/(.*)" rule'] }
      const allowed = new Set(cspDirective(csp, 'script-src') ?? cspDirective(csp, 'default-src') ?? [])
      const seen = new Map() // hash → files
      for (const { file, page } of pages) {
        for (const body of inlineScripts(page)) {
          const h = cspHash(body)
          if (!seen.has(h)) seen.set(h, { files: [], body })
          seen.get(h).files.push(file)
        }
      }
      for (const [h, { files, body }] of seen) {
        if (allowed.has(h)) notes.push(`${h} allowed (${files.length} page${files.length === 1 ? '' : 's'})`)
        else {
          errors.push(
            `inline <script> not allowed by script-src in vercel.json — add ${h}\n` +
            `      in: ${files.join(', ')}\n      script: ${body.slice(0, 100)}${body.length > 100 ? '…' : ''}`,
          )
        }
      }
      const unused = [...allowed].filter(s => /^'sha(256|384|512)-/.test(s) && !seen.has(s))
      const warnings = unused.map(s => `script-src hash ${s} matches no inline script in dist (stale? remove it)`)
      return { errors, warnings, notes }
    },
  },
  {
    name: 'No inline event handlers (on*= attributes)',
    run({ pages }) {
      const errors = []
      for (const { file, page } of pages) {
        for (const { attr, tag } of inlineHandlers(page)) errors.push(`${file}: ${attr}= in ${tag}`)
      }
      return { errors }
    },
  },
  {
    name: 'No NaN in rendered HTML',
    run({ pages }) {
      const errors = []
      const typed = typedNaN()
      for (const { file, page } of pages) {
        const n = countNaN(page, typed)
        if (n) errors.push(`${file}: "NaN" appears ${n}×`)
      }
      return { errors }
    },
  },
  {
    name: 'Every route is pre-rendered',
    run({ pages }) {
      const html = new Map(pages.map(p => [p.file, p.page]))
      const chapters = chapterPaths(readFileSync(join(CONTENT, 'chapters.ts'), 'utf8'))
      if (!chapters.length) return { errors: ['no chapter paths found in src/content/chapters.ts'] }
      // Without a post there is no feed and no blog; with one, the feed names every page it needs.
      const feed = join(DIST, 'blog/feed.xml')
      // (It lists the newest twenty; the older ones are counted from the pages themselves.)
      const posts = existsSync(feed) ? [...new Set([...feedPosts(readFileSync(feed, 'utf8')), ...[...html.keys()].filter(f => f.startsWith('blog/')).map(f => `/${f.slice(0, -5)}`)])] : []
      const routes = [...chapters.filter(p => p !== '/blog' || posts.length), ...posts]
      const errors = []
      if (!posts.length && html.has('blog.html')) errors.push('blog.html: a blog without posts')
      for (const route of [...routes, '/404']) {
        const file = routeFile(route)
        if (!html.has(file)) errors.push(`${route}: dist/${file} is missing`)
        else if (!html.get(file).some(e => e.name === 'h1' && e.attrs.id === 'page-title')) errors.push(`${file}: no <h1 id="page-title"> in the HTML`)
      }
      if (existsSync(join(DIST, '.vite'))) errors.push('dist/.vite would be published: run scripts/postbuild.mjs')
      return { errors, notes: [`${routes.length - posts.length} chapters${posts.length ? ` + ${posts.length} posts` : ''} + 404`] }
    },
  },
  {
    name: 'Search engines get every page, and only those (sitemap.xml, robots.txt)',
    run({ pages }) {
      const own = pages.map(({ file, page }) => ({ file, address: ownAddress(page) }))
      if (own.every(p => !p.address)) return { warnings: ['no page has an address of its own (site.url is empty), so there is no sitemap'] }
      const errors = []
      const origin = new URL(own.find(p => p.address).address).origin
      for (const { file, address } of own) {
        const route = file === '404.html' ? undefined : file === 'index.html' ? '/' : `/${file.slice(0, -5)}`
        if (address !== (route && origin + route)) errors.push(`${file}: calls itself ${address ?? 'nothing'}, expected ${route ? origin + route : 'to be left out of search'}`)
      }
      const read = name => (existsSync(join(DIST, name)) ? readFileSync(join(DIST, name), 'utf8') : '')
      const listed = sitemapAddresses(read('sitemap.xml')), wanted = own.flatMap(p => p.address ?? [])
      for (const a of wanted.filter(a => !listed.includes(a))) errors.push(`sitemap.xml: ${a} is missing`)
      for (const a of listed.filter(a => !wanted.includes(a))) errors.push(`sitemap.xml: ${a} is not a page of the site`)
      if (!read('robots.txt').split('\n').includes(`Sitemap: ${origin}/sitemap.xml`)) errors.push('robots.txt does not name the sitemap')
      return { errors, notes: [`${listed.length} pages at ${origin}`] }
    },
  },
  {
    name: 'Every church fact is filled in ({time}, {times}, {end}, {early}, {address})',
    run({ pages }) {
      // A blog post is printed as it was typed, whatever is in it.
      return { errors: pages.filter(p => !p.file.startsWith('blog')).flatMap(({ file, html }) => openTokens(html).map(t => `${file}: ${t}`)) }
    },
  },
  {
    name: 'Every <img> has alt, width and height',
    run({ pages }) {
      return { errors: pages.flatMap(({ file, page }) => incompleteImages(page).map(i => `${file}: ${i.src} has no ${i.missing.join(', ')}`)) }
    },
  },
  {
    // The privacy note in the footer (content/ui.ts) promises this. Whoever adds statistics, a video, a map or a form: correct the note, then this check.
    name: 'As the privacy note says: no cookies, no statistics, two small things kept, nothing from other companies before a button is pressed',
    run({ pages, csp }) {
      const errors = pages.flatMap(({ file, page }) => foreignLoads(page).map(url => `${file}: loads ${url}`))
      // An address in the CSP may stand with or without https://. What is in quotes ('self', a hash) is none.
      const open = (csp ?? '').split(/[;\s]+/).filter(s => !s.startsWith("'") && /[.*]|^(https?|wss?):/.test(s) && s !== 'https://www.facebook.com')
      if (open.length) errors.push(`vercel.json: the Content-Security-Policy lets in ${open.join(', ')}`)
      if (/set-cookie/i.test(readFileSync(join(ROOT, 'vercel.json'), 'utf8'))) errors.push('vercel.json sets a cookie')
      const kept = []
      for (const f of readdirSync(join(DIST, 'assets')).filter(f => f.endsWith('.js'))) {
        const js = readFileSync(join(DIST, 'assets', f), 'utf8')
        const word = /document\.cookie|cookieStore|sendBeacon|indexedDB|serviceWorker|caches\.open|_vercel\/(insights|speed-insights)/.exec(js)
        if (word) errors.push(`assets/${f}: ${word[0]}`)
        kept.push(...(js.match(/(local|session)Storage(\.setItem\([^,]{0,40}|\[[^\]]{1,40}\]\s*=(?!=)|\.(?!setItem|getItem|removeItem|clear|key|length)\w+\s*=(?!=))/g) ?? []))
      }
      if (kept.length !== 2) errors.push(`the scripts keep ${kept.length} things in the browser (${kept.join(' | ')}); the note says two: the Motion choice and the place on a page`)
      return { errors }
    },
  },
  {
    name: 'Every image, script and stylesheet named in the pages exists',
    run({ pages }) {
      const css = readdirSync(join(DIST, 'assets')).filter(f => f.endsWith('.css')).map(f => ({ file: `assets/${f}`, files: localFiles(readFileSync(join(DIST, 'assets', f), 'utf8')) }))
      return {
        errors: [...pages.map(({ file, page }) => ({ file, files: pageFiles(page) })), ...css].flatMap(({ file, files }) => files.filter(u => !existsSync(join(DIST, u))).map(u => `${file}: ${u} does not exist`)),
      }
    },
  },
  {
    name: 'Size budgets',
    run({ pages }) {
      const results = []
      const assets = readdirSync(join(DIST, 'assets'))
      const home = pages.find(p => p.file === 'index.html')
      if (home) results.push(budget('shared JavaScript', sum(pageAssets(home.page).js), BUDGET.sharedJs))
      const chunk = name => assets.filter(f => f.startsWith(`${name}-`) && f.endsWith('.js')).map(f => `assets/${f}`)
      const light = chunk('light')
      results.push(light.length ? budget('light (sky, line, reveals)', sum(light), BUDGET.light) : { errors: ['no light-*.js chunk: has src/light moved into the shared bundle?'] })
      for (const [name, what, most] of [['wipe', 'page turn (lazy)', BUDGET.turn], ['land', 'land (lazy)', BUDGET.land], ['room', 'room beside the words (lazy, phones only)', BUDGET.room]]) {
        const files = chunk(name)
        results.push(files.length ? budget(what, sum(files), most) : { errors: [`no ${name}-*.js chunk: it must stay a file of its own`] })
      }
      if (home && pageAssets(home.page).js.some(u => /\/(light|wipe|land|room)-/.test(u))) results.push({ errors: ['the light, the page turn, the land or the room beside the words is loaded up front; they must stay lazy imports'] })
      const heaviest = pages.map(p => ({ file: p.file, size: sum(pageAssets(p.page).css) })).sort((a, b) => b.size - a.size)[0]
      if (heaviest) results.push(budget(`CSS (heaviest page, ${heaviest.file})`, heaviest.size, BUDGET.css))
      const each = assets.filter(f => /\.(js|css)$/.test(f)).map(f => `${f} ${gz(`assets/${f}`).toFixed(1)}`)
      return merge([...results, { notes: [`each file, KB gzip: ${each.join(' · ')}`] }])
    },
  },
  {
    name: 'Words waiting for the church to confirm (src/content/data/to-confirm.json)',
    run() {
      const warnings = openQuestions(JSON.parse(readFileSync(join(CONTENT, 'data/to-confirm.json'), 'utf8')))
      return { warnings, notes: warnings.length ? [`${warnings.length} still open (they do not stop the build)`] : [] }
    },
  },
]

function main() {
  if (!existsSync(DIST)) {
    console.error('✗ check-dist: dist/ not found — run the build first')
    process.exit(1)
  }
  const pages = htmlFiles()
  if (pages.length === 0) {
    console.error('✗ check-dist: no .html files in dist/')
    process.exit(1)
  }
  const ctx = { pages, csp: cspFromVercel(JSON.parse(readFileSync(VERCEL, 'utf8'))) }

  let failed = 0
  for (const check of CHECKS) {
    const { errors = [], warnings = [], notes = [] } = check.run(ctx)
    console.log(`${errors.length ? '✗' : '✓'} ${check.name}`)
    for (const n of notes) console.log(`    ${n}`)
    for (const w of warnings) console.log(`  ! ${w}`)
    for (const e of errors) console.log(`  ✗ ${e}`)
    if (errors.length) failed++
  }
  console.log(failed ? `\ncheck-dist: ${failed} check(s) failed (${pages.length} HTML files)` : `\ncheck-dist: all checks passed (${pages.length} HTML files)`)
  process.exit(failed ? 1 : 0)
}

main()
