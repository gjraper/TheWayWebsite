// Post-build checks on dist/ (run by `npm run check` after the build; `npm run check:dist` alone).
// Each check is a named entry in CHECKS returning { errors, warnings, notes }; any error → exit 1.
// Add new checks (pre-rendered routes, budgets, <img> attributes, TODO(content) markers…) by
// appending to CHECKS. Never rewrite vercel.json here: Vercel reads it from the repo.
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { countNaN, cspDirective, cspFromVercel, cspHash, inlineHandlers, inlineScripts } from './lib/dist-html.mjs'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const DIST = join(ROOT, 'dist')
const VERCEL = join(ROOT, 'vercel.json')

/** Every .html file under dist/, with its contents. */
function htmlFiles(dir = DIST) {
  const out = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name)
    if (entry.isDirectory()) out.push(...htmlFiles(p))
    else if (entry.name.endsWith('.html')) out.push({ file: relative(DIST, p), html: readFileSync(p, 'utf8') })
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
      for (const { file, html } of pages) {
        for (const body of inlineScripts(html)) {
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
      for (const { file, html } of pages) {
        for (const { attr, tag } of inlineHandlers(html)) errors.push(`${file}: ${attr}= in ${tag}`)
      }
      return { errors }
    },
  },
  {
    name: 'No NaN in rendered HTML',
    run({ pages }) {
      const errors = []
      for (const { file, html } of pages) {
        const n = countNaN(html)
        if (n) errors.push(`${file}: "NaN" appears ${n}×`)
      }
      return { errors }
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
