// Serve dist/ the way Vercel does, WITH the headers from vercel.json (incl. the CSP), so the
// production security policy can be tested locally:  npm run preview:csp  → http://localhost:4180
// - cleanUrls: /about → about.html; /about.html and trailing slashes redirect (308) to the clean URL
// - unknown paths → 404.html with status 404
// - every vercel.json `headers` rule whose `source` matches is applied, in order (later wins)
// No dependencies (Node http only). Port: PORT env or first argument.
import { createServer } from 'node:http'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { extname, join, normalize, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const DIST = join(ROOT, 'dist')
const PORT = Number(process.env.PORT || process.argv[2] || 4180)
const vercel = JSON.parse(readFileSync(join(ROOT, 'vercel.json'), 'utf8'))

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.ics': 'text/calendar; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
}

/**
 * vercel.json `source` (path-to-regexp syntax) → RegExp. Covers what we use: literal text,
 * raw regex groups `( … )`, and `:name` params (optionally followed by * + ?).
 */
export function sourceToRegExp(source) {
  let re = ''
  for (let i = 0; i < source.length; ) {
    const c = source[i]
    if (c === '(') {
      let depth = 0, j = i
      for (; j < source.length; j++) {
        if (source[j] === '\\') { j++; continue }
        if (source[j] === '(') depth++
        else if (source[j] === ')' && --depth === 0) break
      }
      re += source.slice(i, j + 1)
      i = j + 1
    } else if (c === ':' && /[A-Za-z_]/.test(source[i + 1] ?? '')) {
      const m = /^:([A-Za-z0-9_]+)([*+?]?)/.exec(source.slice(i))
      re += m[2] === '*' ? '(.*)' : m[2] === '+' ? '(.+)' : m[2] === '?' ? '([^/]*)' : '([^/]+)'
      i += m[0].length
    } else {
      re += c.replace(/[.*+?^${}|[\]\\]/g, '\\$&')
      i++
    }
  }
  return new RegExp(`^${re}$`)
}

const rules = (vercel.headers ?? []).map(r => ({ re: sourceToRegExp(r.source), headers: r.headers }))

function file(p) {
  try { return statSync(p).isFile() ? p : null } catch { return null }
}

/** Resolve a URL path to a file in dist (null → 404). */
function resolveFile(pathname) {
  const safe = normalize(join(DIST, pathname))
  if (safe !== DIST && !safe.startsWith(DIST + sep)) return null
  if (pathname === '/') return file(join(DIST, 'index.html'))
  return file(safe) ?? file(`${safe}.html`)
}

const server = createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost')
  let pathname
  try { pathname = decodeURIComponent(url.pathname) } catch { pathname = '/' }

  // cleanUrls + trailingSlash: false → permanent redirects to the canonical path
  let canonical = pathname
  if (canonical.length > 1 && canonical.endsWith('/')) canonical = canonical.replace(/\/+$/, '') || '/'
  if (canonical.endsWith('.html')) canonical = canonical.slice(0, -5).replace(/\/index$/, '/') || '/'
  if (canonical !== pathname && existsSync(DIST)) {
    res.writeHead(308, { Location: canonical + url.search })
    return res.end()
  }

  let path = resolveFile(pathname)
  let status = 200
  if (!path) { path = join(DIST, '404.html'); status = 404 }

  const headers = { 'Content-Type': TYPES[extname(path).toLowerCase()] ?? 'application/octet-stream' }
  for (const rule of rules) {
    if (!rule.re.test(url.pathname)) continue
    for (const { key, value } of rule.headers) {
      for (const k of Object.keys(headers)) if (k.toLowerCase() === key.toLowerCase()) delete headers[k]
      headers[key] = value
    }
  }
  let body
  try { body = readFileSync(path) } catch { res.writeHead(500); return res.end('dist/ missing — run the build') }
  res.writeHead(status, { ...headers, 'Content-Length': body.length })
  res.end(req.method === 'HEAD' ? undefined : body)
})

server.listen(PORT, () => {
  console.log(`Serving dist/ with vercel.json headers (CSP on) at http://localhost:${PORT}`)
})
