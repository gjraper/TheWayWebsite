// @vitest-environment node
/** The sign-in and store for trying the Desk on your own computer, on a copy of made-up files. */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { createServer, type ViteDevServer } from 'vite'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { deskOnThisComputer } from '../../dev'
import { aPost, base64, image, webp, website } from './fakes'

const root = mkdtempSync(join(tmpdir(), 'desk-words-'))
const HOME = 'src/content/data/home.json', read = (p: string) => readFileSync(join(root, p), 'utf8')
let vite: ViteDevServer, at = '', cookie = ''
beforeAll(async () => {
  for (const [p, t] of Object.entries(website())) { mkdirSync(dirname(join(root, p)), { recursive: true }); writeFileSync(join(root, p), t) }
  vite = await createServer({ root, configFile: false, logLevel: 'silent', plugins: [deskOnThisComputer(root)], server: { host: '0.0.0.0', port: 5290, cors: false, ws: false } })
  await vite.listen()
  at = `http://localhost:${vite.config.server.port === 0 ? 0 : (vite.httpServer!.address() as { port: number }).port}`
})
afterAll(async () => { await vite.close(); rmSync(root, { recursive: true, force: true }) })
const get = (path: string) => fetch(at + path, { headers: { cookie }, redirect: 'manual' })
const send = (path: string, body: unknown, origin = at) => fetch(at + path, { method: 'POST', body: JSON.stringify(body), headers: { cookie, origin, 'content-type': 'application/json' } })

it('listens on this computer only, even when asked otherwise', () => {
  expect(vite.config.server.host).toBe('localhost')
  expect(['127.0.0.1', '::1']).toContain((vite.httpServer!.address() as { address: string }).address)
})

it('signs in a made-up editor along the same way', async () => {
  expect((await get('/api/content')).status).toBe(401)
  const out = await get('/api/login?to=/blog'), keep = out.headers.getSetCookie()[0]!.split(';')[0]!
  const back = await fetch(at + out.headers.get('location'), { headers: { cookie: keep }, redirect: 'manual' })
  expect(back.headers.get('location')).toBe(`${at}/blog`)
  cookie = back.headers.getSetCookie()[0]!.split(';')[0]!
  expect(await (await get('/api/session')).json()).toMatchObject({ user: { email: 'editor@example.com' }, local: true })
})

it('publishes to the files, refuses other origins, and undoes', async () => {
  const was = read(HOME), { docs } = await (await get('/api/content')).json() as any
  const body = {
    changes: [{ kind: 'doc', id: 'home', ...docs.home, value: { ...docs.home.value, welcome: 'Come in' } }, { kind: 'post', slug: 'new', base: null, value: aPost({ image: image('a.webp') }) }],
    images: [{ name: 'a.webp', data: base64(webp()) }], confirmed: [],
  }
  expect((await send('/api/publish', body, 'http://localhost:5199')).status).toBe(403)
  expect(read(HOME)).toBe(was)
  const { commit } = await (await send('/api/publish', body)).json() as any
  expect(JSON.parse(read(HOME)).welcome).toBe('Come in')
  expect(Buffer.from(await (await get('/images/blog/a.webp')).arrayBuffer())).toEqual(Buffer.from(webp()))
  expect(await (await get('/api/history')).json()).toMatchObject([{ id: commit, who: 'Test Editor', details: ['Home, Welcome line'], canUndo: true }])
  expect(await (await get(`/api/live?commit=${commit}`)).json()).toEqual({ live: true })
  expect((await send('/api/undo', { id: commit })).status).toBe(200)
  expect(read(HOME)).toBe(was)
  expect(existsSync(join(root, 'src/content/blog/new.json'))).toBe(false)
  expect(existsSync(join(root, 'public/images/blog/a.webp'))).toBe(false)
  expect(read('README.md')).toBe('Not for the Desk.')
})

it('notices a file that was changed beside it', async () => {
  const { docs } = await (await get('/api/content')).json() as any
  writeFileSync(join(root, HOME), read(HOME).replace(docs.home.value.welcome, 'By hand'))
  expect((await send('/api/publish', { changes: [{ kind: 'doc', id: 'home', ...docs.home, value: { ...docs.home.value, welcome: 'Mine' } }] })).status).toBe(409)
})

it('has no git in it', () => {
  expect(readFileSync(new URL('../../dev.ts', import.meta.url), 'utf8')).not.toMatch(/child_process|spawn|exec\w*\(/)
})
