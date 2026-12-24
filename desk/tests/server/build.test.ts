// @vitest-environment node
/** What is deployed: the real bundle, started like Vercel starts it. */
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { readSettings } from '../../server/config'
import { fromSettings } from '../../server/index'

const DESK = fileURLToPath(new URL('../..', import.meta.url))
const GOOD = {
  DESK_URL: 'https://desk.example', SITE_URL: 'https://website.example/', SESSION_SECRET: 'test-0123456789-abcdefghijklmnopqrstuvwxyz-test',
  GOOGLE_CLIENT_ID: 'test.apps.googleusercontent.com', GOOGLE_CLIENT_SECRET: 'made-up-secret', EDITORS: 'Editor@example.com, second@example.com',
  GITHUB_TOKEN: 'github_pat_00000000000000000000', GITHUB_REPO: 'example/website', CONTENT_BRANCH: 'main',
}

describe('the settings (rule 9)', () => {
  it('reads good ones', () => expect(readSettings(GOOD)).toMatchObject({ deskUrl: 'https://desk.example', siteUrl: 'https://website.example', editors: ['editor@example.com', 'second@example.com'] }))

  it.each<[keyof typeof GOOD, string]>([
    ...Object.keys(GOOD).map(k => [k as keyof typeof GOOD, ''] as [keyof typeof GOOD, string]),
    ['DESK_URL', 'http://desk.example'], ['DESK_URL', 'https://desk.example/path'], ['SESSION_SECRET', 'short'], ['SESSION_SECRET', 'a'.repeat(64)], ['EDITORS', 'not an address'], ['EDITORS', '*'], ['EDITORS', '@example.com'],
    ['GITHUB_TOKEN', 'ghp_00000000000000000000'], ['GITHUB_REPO', 'a/b/c'], ['GITHUB_REPO', '../x'], ['CONTENT_BRANCH', '../main'],
  ])('refuses to work with %s = %j, and says so only in the log', async (name, value) => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const desk = fromSettings({ ...GOOD, [name]: value })
    for (const path of ['/api/session', '/api/login', '/api/content']) {
      const r = await desk(new Request(`https://desk.example${path}`)), text = await r.text()
      expect(r.status).toBe(503)
      expect(text).not.toContain(name)
    }
    expect(log.mock.lastCall!.join()).toContain(`: ${name}.`)
    log.mockRestore()
  })

  it('are all in .env.example, without values', () => {
    const lines = readFileSync(join(DESK, '.env.example'), 'utf8').split('\n').filter(l => l && !l.startsWith('#'))
    expect(lines.sort()).toEqual(Object.keys(GOOD).map(k => `${k}=`).sort())
  })
})

describe('the deployed bundle', () => {
  const out = mkdtempSync(join(tmpdir(), 'desk-out-'))
  let server: Server, at = '', code = ''
  beforeAll(async () => {
    execFileSync(process.execPath, ['build.mjs', '--server'], { cwd: DESK, env: { ...process.env, DESK_OUT: out } })
    code = readFileSync(join(out, 'functions/api.func/index.mjs'), 'utf8')
    Object.assign(process.env, GOOD)
    const { default: handler } = await import(/* @vite-ignore */ pathToFileURL(join(out, 'functions/api.func/index.mjs')).href)
    server = createServer(handler).listen(0, '127.0.0.1')
    await new Promise(done => server.once('listening', done))
    at = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  })
  afterAll(() => { server.close(); rmSync(out, { recursive: true, force: true }); for (const k of Object.keys(GOOD)) delete process.env[k] })

  it('has nothing of the sign-in for trying it out (rule 10)', () => {
    // The marker really is in the file it is meant to betray.
    expect(readFileSync(join(DESK, 'dev.ts'), 'utf8')).toContain("LOCAL_ONLY = 'desk-local-sign-in'")
    for (const trace of ['desk-local-sign-in', 'LOCAL_ONLY', 'fileStore', 'editor@example.com', 'Test Editor', 'DESK_CONTENT_DIR', 'writeFileSync']) expect(code).not.toContain(trace)
  })

  it('needs no packages beside it', () => {
    expect([...code.matchAll(/^import .* from "([^"]+)"/gm)].map(m => m[1]).filter(m => !m!.startsWith('node:'))).toEqual([])
  })

  it('is described for Vercel', () => {
    const config = JSON.parse(readFileSync(join(out, 'config.json'), 'utf8')), vc = JSON.parse(readFileSync(join(out, 'functions/api.func/.vc-config.json'), 'utf8'))
    expect(vc).toMatchObject({ runtime: 'nodejs24.x', handler: 'index.mjs', launcherType: 'Nodejs' })
    expect(config.version).toBe(3)
    expect(config.routes[0].headers['Content-Security-Policy']).toContain("frame-ancestors 'none'")
    expect(readFileSync(join(out, 'functions/api/session.func/index.mjs'), 'utf8')).toBe(code)
    const photo = config.routes.find((r: any) => r.dest?.startsWith('/api/picture'))
    expect(new RegExp(`^${photo.src}$`).test('/images/blog/../../x.webp')).toBe(false)
  })

  const ask = (path: string, init: RequestInit & { host?: string } = {}) => new Promise<{ status: number; headers: Record<string, any>; text: string }>((done, fail) => {
    // Node's own client, because fetch does not let a test choose the Host.
    import('node:http').then(({ request }) => {
      const r = request(at + path, { method: init.method, headers: { Host: init.host ?? 'desk.example', ...(init.headers as object) } }, res => {
        let text = ''
        res.on('data', c => { text += c }).on('end', () => done({ status: res.statusCode!, headers: res.headers, text }))
      })
      r.on('error', fail).end(init.body as string)
    }, fail)
  })

  it('answers', async () => {
    const r = await ask('/api/session')
    expect([r.status, JSON.parse(r.text)]).toEqual([200, { user: null, siteUrl: 'https://website.example', local: false }])
    const login = await ask('/api/login?to=/blog')
    expect(login.headers.location).toContain('https://accounts.google.com/')
    expect(login.headers['set-cookie'][0]).toMatch(/^__Host-desk-sign-in=.*Secure/)
    expect((await ask('/api/publish', { method: 'POST', body: '{}', headers: { 'Content-Type': 'application/json', Origin: 'https://desk.example' } })).status).toBe(401)
    expect((await ask('/api/publish', { method: 'POST', body: '{}', headers: { 'Content-Type': 'application/json' } })).status).toBe(403)
    expect((await ask('/images/blog/a.webp')).status).toBe(401)
    expect((await ask('/api/session', { host: 'old.example' })).status).toBe(403)
    expect((await ask('//evil.example/api/session')).status).toBe(404)
    expect((await ask('/api/session', { host: 'a b' })).status).toBe(400)
  })
})
