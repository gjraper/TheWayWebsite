/**
 * Builds the Desk into .vercel/output, the folder Vercel puts online as it is
 * (Build Output API v3: https://vercel.com/docs/build-output-api):
 *
 *   static/               the screens, built by Vite
 *   functions/api.func/   the server, one file, built by esbuild from server/index.ts
 *   config.json           headers, and which address goes where
 */
import { mkdirSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build as bundle } from 'esbuild'
import { build } from 'vite'
import { SECURITY } from './server/headers.ts'

const HERE = dirname(fileURLToPath(import.meta.url))
const OUT = process.env.DESK_OUT ?? join(HERE, '.vercel/output')
const json = (file, value) => writeFileSync(join(OUT, file), `${JSON.stringify(value, null, 2)}\n`)

rmSync(OUT, { recursive: true, force: true })
if (!process.argv.includes('--server')) await build({ root: HERE, configFile: join(HERE, 'vite.config.ts'), build: { outDir: join(OUT, 'static'), emptyOutDir: true } })

// A font or picture that Vite cannot find is only a notice, and would be missing online.
const assets = join(OUT, 'static/assets')
if (!process.argv.includes('--server')) for (const f of readdirSync(assets)) if (f.endsWith('.css') && readFileSync(join(assets, f), 'utf8').includes('node_modules')) throw new Error(`${f} points at a font that was not found`)

const FUNC = 'functions/api.func'
await bundle({
  entryPoints: [join(HERE, 'server/index.ts')], outfile: join(OUT, FUNC, 'index.mjs'),
  bundle: true, platform: 'node', format: 'esm', target: 'node24', legalComments: 'none', logLevel: 'warning',
})
json(`${FUNC}/.vc-config.json`, { runtime: 'nodejs24.x', handler: 'index.mjs', launcherType: 'Nodejs', shouldAddHelpers: false, supportsResponseStreaming: false, maxDuration: 60 })

// The same function under the address of every call. No address is rewritten on the way, so the
// server sees the one the browser asked for.
mkdirSync(join(OUT, 'functions/api'))
for (const call of ['session', 'login', 'callback', 'logout', 'content', 'publish', 'history', 'undo', 'live', 'picture']) symlinkSync('../api.func', join(OUT, `functions/api/${call}.func`))

json('config.json', {
  version: 3,
  routes: [
    { src: '/.*', headers: SECURITY, continue: true },
    { src: '/assets/.*', headers: { 'Cache-Control': 'public, max-age=31536000, immutable' }, continue: true },
    { src: '/images/blog/([a-z0-9-]+\\.(?:webp|jpg))', dest: '/api/picture?name=$1' },
    { handle: 'filesystem' },
    // An /api address that does not exist: the server says so.
    { src: '/api(?:/.*)?', dest: '/api' },
    { src: '/assets/.*', status: 404, headers: { 'Cache-Control': 'no-store' } },
    // Every other address is a screen.
    { src: '/.*', dest: '/index.html' },
  ],
})
console.log(`✓ the Desk is in ${OUT}`)
