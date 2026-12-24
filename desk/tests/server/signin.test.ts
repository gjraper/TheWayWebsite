// @vitest-environment node
import { SignJWT } from 'jose'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { localPath } from '../../server/app'
import { CLIENT, DESK, EDITOR, SITE, setUp } from './fakes'

let d: Awaited<ReturnType<typeof setUp>>
beforeEach(async () => { vi.spyOn(console, 'error').mockImplementation(() => {}); d = await setUp() })
const who = async () => (await (await d.get('/api/session')).json()).user

describe('signing in with Google', () => {
  it('goes to Google, comes back and lands where the editor was', async () => {
    const { there, answer } = await d.signIn('/page/home?at=welcome')
    expect(there.origin + there.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth')
    expect(Object.fromEntries(there.searchParams)).toMatchObject({ client_id: CLIENT, redirect_uri: `${DESK}/api/callback`, response_type: 'code', code_challenge_method: 'S256', prompt: 'select_account' })
    expect(d.goog.asked[0]!.get('code_verifier')).toMatch(/^[\w-]{43}$/)
    expect(answer.status).toBe(302)
    expect(answer.headers.get('location')).toBe(`${DESK}/page/home?at=welcome`)
    expect(await (await d.get('/api/session')).json()).toEqual({ user: EDITOR, siteUrl: SITE, local: false })
  })

  it('sets a __Host- cookie that scripts cannot read, for 12 hours (rule 3)', async () => {
    const cookie = (await d.signIn()).answer.headers.getSetCookie()[0]!
    expect(cookie).toMatch(/^__Host-desk-session=/)
    for (const part of ['Path=/', 'Max-Age=43200', 'HttpOnly', 'SameSite=Lax', 'Secure']) expect(cookie).toContain(part)
    expect(cookie).not.toContain('Domain')
  })

  it.each([
    ['forged', () => { d.goog.forged = true }],
    ['too old', () => { const t = Math.floor(Date.now() / 1000); d.goog.claims = { iat: t - 7200, exp: t - 3600 } }],
    ['meant for another app', () => { d.goog.claims = { aud: 'other.apps.googleusercontent.com' } }],
    ['asked for by another app', () => { d.goog.claims = { azp: 'other.apps.googleusercontent.com' } }],
    ['from somebody else than Google', () => { d.goog.claims = { iss: 'https://evil.example' } }],
    ['with another nonce', () => { d.goog.claims = { nonce: 'another' } }],
    ['without a signature', () => { d.goog.token = `${btoa('{"alg":"none"}')}.${btoa(JSON.stringify({ email: EDITOR.email, aud: CLIENT, email_verified: true }))}.` }],
    ['signed with our public key as a password', () => { d.goog.token = 'eyJhbGciOiJIUzI1NiJ9.e30.x' }],
    ['with an address Google did not confirm', () => { d.goog.claims = { email_verified: false } }],
  ])('refuses a token %s (rule 4)', async (_, attack) => {
    attack()
    const { answer } = await d.signIn()
    expect(answer.status).toBeGreaterThanOrEqual(400)
    expect(answer.headers.getSetCookie().join()).not.toContain('desk-session')
    expect(await who()).toBeNull()
  })

  it.each([
    ['somebody@gmail.com', undefined, true], ['Somebody@GoogleMail.com', undefined, true], [EDITOR.email, 'Example.com', true],
    [EDITOR.email, undefined, false], [EDITOR.email, 'other.example', false], [EDITOR.email, true, false], ['office@mail.example.com', 'example.com', false],
    ['x@notgmail.com', undefined, false], ['x@gmail.com.example', undefined, false],
  ])('%s with the organization %j: %j (rule 4)', async (email, hd, good) => {
    d.config.editors = [email.toLowerCase()]
    d.goog.claims = { email, hd }
    const { answer } = await d.signIn()
    expect(answer.status).toBe(good ? 302 : 403)
    expect(await who()).toEqual(good ? { ...EDITOR, email: email.toLowerCase() } : null)
    if (!good) expect(await answer.text()).toContain('Please use a Gmail address')
  })

  it('refuses another state, no cookie, and the same answer a second time', async () => {
    expect((await d.signIn('/', b => b.searchParams.set('state', 'mine'))).answer.status).toBe(400)
    const { back, answer } = await d.signIn()
    expect(answer.headers.getSetCookie().join()).toMatch(/__Host-desk-sign-in=; Path=\/; Max-Age=0/)
    // The browser has thrown the cookie away, so the address alone is worth nothing.
    expect((await d.get(back.pathname + back.search, { cookie: '' })).status).toBe(400)
  })

  it('tells somebody who is not on the list which address was used', async () => {
    d.goog.claims = { email: 'New.Person@example.com', name: '<script>' }
    const { answer } = await d.signIn(), html = await answer.text()
    expect(answer.status).toBe(403)
    expect(html).toContain('new.person@example.com')
    expect(html).toContain('href="/api/login"')
    expect(html).not.toContain('<script')
    expect(await who()).toBeNull()
  })

  it('writes an address as text, whatever it looks like', async () => {
    d.goog.claims = { email: '"<img src=x>"@example.com' }
    expect(await (await d.signIn()).answer.text()).not.toContain('<img')
  })

  it('goes back quietly after Cancel', async () => {
    const { answer } = await d.signIn('/', b => { b.search = '?error=access_denied' })
    expect([answer.status, answer.headers.get('location')]).toEqual([302, `${DESK}/`])
  })
})

it.each(['//evil.example', '/\\evil.example', '\\\\evil.example', 'https://evil.example', '/.//evil.example', '/x/..//evil.example', '/\t/evil.example', '/%0d%0aSet-Cookie:x', 'javascript:alert(1)', '', '/api/logout', '/x/../api/login', null])('never leaves the Desk after the sign-in: %j', to => {
  const path = localPath(to, DESK)
  expect(new URL(path, DESK).origin).toBe(DESK)
  expect(path).toMatch(/^\/(?![/\\])/)
  expect(path).not.toMatch(/^\/api\/|[\r\n]/)
})
it('keeps a good path', () => expect(localPath('/page/home?at=a.b#c', DESK)).toBe('/page/home?at=a.b#c'))

describe('the session', () => {
  it('ends at once for somebody taken off the list (rule 3)', async () => {
    await d.signIn()
    expect((await d.get('/api/content')).status).toBe(200)
    d.config.editors = ['someone-else@example.com']
    expect((await d.get('/api/content')).status).toBe(401)
    expect((await d.publishDoc('home', v => { v.welcome = 'Mine' })).status).toBe(401)
    expect(await who()).toBeNull()
  })

  it('refuses a cookie that was made up, changed, too old or meant for something else', async () => {
    const { cookie } = await d.signIn(), good = d.cookie()
    const make = (secret: string, aud = 'session', exp = '1h') => new SignJWT({ email: EDITOR.email }).setProtectedHeader({ alg: 'HS256' }).setIssuer('desk').setAudience(aud).setExpirationTime(exp).sign(new TextEncoder().encode(secret))
    const own = '__Host-desk-session='
    expect((await d.get('/api/content', { cookie: own + await make(d.config.secret) })).status).toBe(200) // the test itself works
    const [head, , sign] = good.slice(own.length).split('.')
    for (const bad of [
      own + await make('another-secret-another-secret-another-secret'), own + await make(d.config.secret, 'session', '-1h'), own + await make(d.config.secret, 'sign-in'),
      `${own}${head}.${btoa(JSON.stringify({ email: EDITOR.email, iss: 'desk', aud: 'session', exp: 9e9 })).replace(/=/g, '')}.${sign}`,
      cookie.replace('sign-in', 'session'), own, '',
    ]) expect((await d.get('/api/content', { cookie: bad })).status).toBe(401)
  })

  it('is needed for everything but the sign-in', async () => {
    for (const p of ['/api/content', '/api/history', `/api/live?commit=${'a'.repeat(40)}`, '/images/blog/a.webp']) expect((await d.get(p)).status).toBe(401)
    for (const p of ['/api/publish', '/api/undo']) expect((await d.send(p, {})).status).toBe(401)
  })

  it('ends with a sign-out', async () => {
    await d.signIn()
    const r = await d.send('/api/logout', {})
    expect(r.headers.getSetCookie()[0]).toMatch(/^__Host-desk-session=; Path=\/; Max-Age=0/)
  })
})

describe('requests from elsewhere (rule 5)', () => {
  beforeEach(async () => { await d.signIn() })
  it.each([
    ['another website', { origin: 'https://evil.example' }], ['the same name with http', { origin: 'http://desk.example' }], ['a look-alike', { origin: `${DESK}.evil.example` }],
    ['a page without a name', { origin: 'null' }], ['a form', { 'content-type': 'application/x-www-form-urlencoded' }], ['a form with text', { 'content-type': 'text/plain' }],
  ])('refuses %s', async (_, headers) => {
    for (const p of ['/api/publish', '/api/undo', '/api/logout']) expect((await d.send(p, {}, headers as Record<string, string>)).status).toBeGreaterThanOrEqual(403)
  })
  it('refuses a request that does not say where it is from', async () => {
    const r = await d.desk(new Request(`${DESK}/api/publish`, { method: 'POST', body: '{}', headers: { 'content-type': 'application/json', cookie: d.cookie() } }))
    expect(r.status).toBe(403)
  })
  it('does not change anything by just opening an address', async () => {
    for (const p of ['/api/publish', '/api/undo', '/api/logout']) expect((await d.get(p)).status).toBe(404)
  })
  it('answers only at its own address, so an older version with older settings is no way in', async () => {
    const r = await d.desk(new Request('https://desk-old.example/api/content', { headers: { cookie: d.cookie() } }))
    expect(r.status).toBe(403)
    expect((await d.desk(new Request('https://desk-old.example/api/login'))).headers.get('location')).toBe(`${DESK}/api/login`)
  })
})

it('sends the security headers with every answer', async () => {
  for (const r of [await d.get('/api/session'), await d.get('/api/nothing'), await d.get('/api/login'), await d.get('/api/callback')]) {
    expect(r.headers.get('content-security-policy')).toMatch(/default-src 'none'.*frame-ancestors 'none'/)
    expect(r.headers.get('content-security-policy')).not.toContain('unsafe')
    expect(r.headers.get('cache-control')).toBe('no-store')
    expect(r.headers.get('x-content-type-options')).toBe('nosniff')
  }
})
