/**
 * Serves .vercel/output on this computer, roughly the way Vercel does: the headers and routes of
 * config.json, the static files, and the deployed function itself, for testing before it goes online.
 *
 *   npm run build && npm run preview     → http://localhost:5211
 *
 * Settings that are not in the environment get made-up values: the pages and refusals can be tried,
 * a sign-in or a publish needs the real ones. The function believes it is on https, as on Vercel.
 */
import { createServer } from 'node:http'
import { readFileSync, statSync } from 'node:fs'
import { dirname, extname, join, normalize, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const OUT = process.env.DESK_OUT ?? join(dirname(fileURLToPath(import.meta.url)), '.vercel/output')
const PORT = Number(process.env.PORT ?? 5211)
const MADE_UP = {
  DESK_URL: `https://localhost:${PORT}`, SITE_URL: 'https://website.example', SESSION_SECRET: 'only-for-trying-out-0123456789-abcdefghijklmnopqrstuvwxyz',
  GOOGLE_CLIENT_ID: 'made-up.apps.googleusercontent.com', GOOGLE_CLIENT_SECRET: 'made-up-secret', EDITORS: 'editor@example.com',
  GITHUB_TOKEN: 'github_pat_made_up_made_up_made_up', GITHUB_REPO: 'example/website', CONTENT_BRANCH: 'main',
}
// "DESK_URL=" (empty) in front of the command leaves a setting out, to see what happens then.
for (const [k, v] of Object.entries(MADE_UP)) process.env[k] ??= v

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain; charset=utf-8' }
const { routes } = JSON.parse(readFileSync(join(OUT, 'config.json'), 'utf8'))
const { default: handler } = await import(pathToFileURL(join(OUT, 'functions/api.func/index.mjs')).href)
/** A path inside a folder of the output, or an error. */
const inside = (dir, path) => { const root = join(OUT, dir), f = join(root, path); if (!f.startsWith(root + sep)) throw new Error('outside'); return f }
const isFunction = path => { try { return statSync(inside('functions', `${normalize(path)}.func`)).isDirectory() } catch { return false } }
const file = path => { try { const f = inside('static', normalize(path)); return statSync(f).isFile() ? f : null } catch { return null } }

createServer((req, res) => {
  // A whole address instead of a path: no browser asks like that.
  if (!req.url.startsWith('/')) { res.writeHead(400); return res.end() }
  // On Vercel the browser is on https, and says so.
  if (req.headers.origin === `http://localhost:${PORT}`) req.headers.origin = `https://localhost:${PORT}`
  let [path, query = ''] = req.url.split('?')
  const headers = {}
  const serve = () => {
    if (isFunction(path)) { handler(req, res); return true }
    const f = file(path === '/' ? '/index.html' : path)
    if (!f) return false
    res.writeHead(200, { 'Content-Type': TYPES[extname(f)] ?? 'application/octet-stream', ...headers })
    res.end(readFileSync(f))
    return true
  }
  for (const r of routes) {
    if (r.handle === 'filesystem') { if (serve()) return; continue }
    const m = new RegExp(`^${r.src}$`).exec(path)
    if (!m) continue
    Object.assign(headers, r.headers)
    if (r.status) { res.writeHead(r.status, headers); return res.end() }
    if (r.dest) {
      [path, query = query] = r.dest.replace(/\$(\d)/g, (_, n) => m[n]).split('?')
      // Which of the two addresses Vercel shows the function after a rewrite, its documentation does
      // not say plainly. The server understands both; here it gets the new one.
      if (path !== '/api') req.url = query ? `${path}?${query}` : path
      if (serve()) return
    }
  }
  res.writeHead(404, headers).end()
}).listen(PORT, 'localhost', () => console.log(`The Desk as it will be on Vercel: http://localhost:${PORT}`))
