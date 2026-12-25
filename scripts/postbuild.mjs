// After the build: remove build-only artefacts so they are never deployed publicly, say which commit this
// is (the Desk reads version.json to tell an editor that a change is live), and give search engines the
// list of pages. The list is made from the finished pages, so it always says what they say themselves.
import { readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { elements, ownAddress, sitemap } from './lib/dist-html.mjs'

rmSync('dist/.vite', { recursive: true, force: true })
writeFileSync('dist/version.json', `${JSON.stringify({ commit: process.env.VERCEL_GIT_COMMIT_SHA || null })}\n`)

const addresses = readdirSync('dist', { recursive: true })
  .filter(f => f.endsWith('.html'))
  .map(f => ownAddress(elements(readFileSync(`dist/${f}`, 'utf8'))))
  .filter(Boolean)
  .sort()
// Without an address of its own (site.url empty) the site has nothing to list.
if (addresses.length) {
  writeFileSync('dist/sitemap.xml', sitemap(addresses))
  writeFileSync('dist/robots.txt', `${readFileSync('public/robots.txt', 'utf8').trimEnd()}\n\nSitemap: ${new URL('/sitemap.xml', addresses[0])}\n`)
}
console.log(`✓ postbuild: removed dist/.vite, wrote dist/version.json${addresses.length ? ` and dist/sitemap.xml (${addresses.length} pages)` : ''}`)
