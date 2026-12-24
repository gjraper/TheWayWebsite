/**
 * The Desk's server: one function from a request to an answer, nothing but web standards.
 * Runs on Vercel (index.ts) and, with another store and sign-in, in the dev server (dev.ts).
 * The security rules are numbered in docs/decisions/0008-the-desk.md.
 */
import { createHash } from 'node:crypto'
import type { Config } from './config.ts'
import { Fault, Refuse, log } from './errors.ts'
import { pathOf } from './files.ts'
import type { Auth } from './google.ts'
import { SECURITY, csp } from './headers.ts'
import { authorName } from './message.ts'
import { content, history, publish, undo } from './publish.ts'
import { cookies } from './session.ts'
import type { Store } from './store.ts'
import { LIMITS, type Session, type User } from './types.ts'

export interface Desk { store: Store; auth: Auth; config: Config; fetch?: typeof fetch }

/** A path on the Desk to go to after the sign-in; anything else becomes the first page. */
export function localPath(to: unknown, deskUrl: string): string {
  // eslint-disable-next-line no-control-regex
  if (typeof to !== 'string' || !/^\/(?![/\\])/.test(to) || /[\\\u0000-\u0020\u007f]/.test(to) || to.length > 500) return '/'
  try {
    const u = new URL(to, deskUrl), path = u.pathname + u.search + u.hash
    return u.origin === deskUrl && !path.startsWith('//') && !path.startsWith('/api/') ? path : '/'
  } catch { return '/' }
}

export function createDesk({ store, auth, config, fetch: ask = fetch }: Desk): (request: Request) => Promise<Response> {
  const cookie = cookies(config)
  const host = new URL(config.deskUrl).host

  const json = (value: unknown, status = 200, headers?: HeadersInit) => Response.json(value, { status, headers })
  /** To another address, with cookies to set. */
  const go = (url: string, ...set: string[]) => new Response(null, { status: 302, headers: [['Location', url], ...set.map(c => ['Set-Cookie', c] as [string, string])] })

  /** Who is asking. The list of editors is read every time, so taking somebody off works at once (rule 3). */
  async function userOf(request: Request): Promise<User | null> {
    const s = await cookie.read('session', request)
    return s && typeof s.email === 'string' && config.editors.includes(s.email) ? { name: String(s.name ?? ''), email: s.email } : null
  }
  async function editor(request: Request): Promise<User> {
    const user = await userOf(request)
    if (!user) throw new Refuse(401, 'Please sign in again. Nothing you wrote is lost.')
    return user
  }

  /** Something that changes the website or the session: only from our own pages, and as JSON (rule 5). */
  function ours(request: Request) {
    if (request.headers.get('origin') !== config.deskUrl) throw new Refuse(403, 'This request did not come from the Desk.')
    if (!/^application\/json\s*(?:;|$)/i.test(request.headers.get('content-type') ?? '')) throw new Refuse(415, 'This request did not come from the Desk.')
  }

  const lately = new Map<string, number[]>()
  /** At most 30 times in ten minutes. Counted in memory: enough against a stuck button or script. */
  function notTooOften(who: string) {
    const now = Date.now(), times = (lately.get(who) ?? []).filter(t => now - t < 600_000)
    if (times.length >= 30) throw new Refuse(429, 'That was a lot in a short time. Please wait a few minutes and try again.')
    lately.set(who, [...times, now])
  }

  async function live(commit: string | null): Promise<boolean> {
    if (!commit || !/^[0-9a-f]{40}$/.test(commit)) throw new Refuse(400, 'The Desk could not read this request. Please reload the page and try again.')
    if (config.local) return true
    try {
      const r = await ask(`${config.siteUrl}/version.json`, { cache: 'no-store', signal: AbortSignal.timeout(5000) })
      if (!r.ok) throw new Fault(`version.json: ${r.status}`)
      const shown = ((await r.json()) as { commit?: unknown }).commit
      if (typeof shown !== 'string' || !/^[0-9a-f]{40}$/.test(shown)) throw new Fault('version.json names no commit')
      // A later publish may have gone live in its place.
      return shown === commit || await store.contains(shown, commit)
    } catch (e) { log('live', e); return false }
  }

  /** A picture of a post. From the store and not from the website, where a new one is missing until the build is done. */
  async function picture(name: string): Promise<Response> {
    const path = pathOf({ kind: 'image', name }), file = path && (await store.read()).files.get(path)
    if (!file) throw new Refuse(404, 'There is no such photograph.')
    return new Response(await store.picture(file.id) as Uint8Array<ArrayBuffer>, { headers: { 'Content-Type': name.endsWith('.webp') ? 'image/webp' : 'image/jpeg', 'Cache-Control': 'private, max-age=3600' } })
  }

  async function answer(request: Request, url: URL): Promise<Response> {
    const { pathname: path, searchParams: query } = url
    // Older versions of the Desk stay reachable at addresses of their own, with the settings (and editors) of their day.
    if (url.host !== host) {
      if (path === '/api/login') return go(`${config.deskUrl}/api/login`)
      throw new Refuse(403, `Please open the Desk at ${config.deskUrl}`)
    }
    const photo = path === '/api/picture' ? query.get('name') ?? '' : /^\/images\/blog\/([^/]+)$/.exec(path)?.[1]
    const call = `${request.method} ${photo === undefined ? path : '/api/picture'}`

    switch (call) {
      case 'GET /api/session': return json({ user: await userOf(request), siteUrl: config.siteUrl, local: !!config.local } satisfies Session)
      case 'GET /api/login': {
        const { url: there, keep } = auth.start()
        return go(there, await cookie.make('sign-in', { ...keep, to: localPath(query.get('to') ?? '/', config.deskUrl) }))
      }
      case 'GET /api/callback': {
        const keep = await cookie.read('sign-in', request)
        // "Cancel" at Google.
        if (keep && query.has('error')) return go(`${config.deskUrl}/`, cookie.clear('sign-in'))
        if (!keep) throw new Refuse(400, 'The sign-in took too long, or was opened twice. Please try again.')
        const user = await auth.finish(url, keep)
        if (!config.editors.includes(user.email)) throw new Refuse(403, '', { address: user.email })
        const session = await cookie.make('session', { email: user.email, name: authorName(user.name) })
        return go(config.deskUrl + localPath(keep.to, config.deskUrl), session, cookie.clear('sign-in'))
      }
      case 'POST /api/logout': ours(request); return json({}, 200, { 'Set-Cookie': cookie.clear('session') })
      case 'GET /api/content': await editor(request); return json(await content(store))
      case 'GET /api/history': await editor(request); return json(await history(store))
      case 'GET /api/live': await editor(request); return json({ live: await live(query.get('commit')) })
      case 'GET /api/picture': await editor(request); return picture(photo!)
      case 'POST /api/publish': case 'POST /api/undo': {
        ours(request)
        const user = await editor(request)
        notTooOften(user.email)
        const body = await readJson(request), who = authorName(user.name)
        return json(call === 'POST /api/undo' ? await undo(store, who, (body as { id?: unknown } | null)?.id) : await publish(store, who, body))
      }
    }
    throw new Refuse(404, 'There is nothing at this address.')
  }

  return async request => {
    let url: URL | undefined, out: Response
    try {
      url = new URL(request.url)
      out = await answer(request, url)
    } catch (e) {
      const known = e instanceof Refuse ? e : new Refuse(500, 'Something went wrong on our side. Nothing was changed. Please try again in a minute.')
      if (known !== e) log(`${request.method} ${url?.pathname.replace(/[^\w/.-]/g, '') ?? ''}`, e)
      // These two are opened by the browser itself, so the answer is a page and not JSON.
      out = url?.pathname === '/api/callback' || url?.pathname === '/api/login'
        ? page(known, [cookie.clear('sign-in')])
        : json({ error: known.message, ...known.more }, known.status)
    }
    if (!out.headers.has('Cache-Control')) out.headers.set('Cache-Control', 'no-store')
    for (const [k, v] of Object.entries(SECURITY)) if (!out.headers.has(k)) out.headers.set(k, v)
    return out
  }
}

/** The body as JSON, but never more than the limit, whatever the headers say. */
async function readJson(request: Request): Promise<unknown> {
  const large = () => new Refuse(413, 'This is too much for one time. Please publish fewer photographs at once.')
  if (Number(request.headers.get('content-length')) > LIMITS.body) throw large()
  const parts: Uint8Array[] = []
  let size = 0
  const reader = request.body?.getReader()
  for (let r = await reader?.read(); r && !r.done; r = await reader!.read()) {
    size += r.value.length
    if (size > LIMITS.body) { await reader!.cancel(); throw large() }
    parts.push(r.value)
  }
  try { return JSON.parse(Buffer.concat(parts).toString('utf8')) } catch { throw new Refuse(400, 'The Desk could not read this request. Please reload the page and try again.') }
}

/* --- The sign-in did not work: a page of its own ------------------------------------------------- */

// Only the browser's own colours: the design lives in the screens.
const STYLE = 'html{color-scheme:light dark}body{max-width:32rem;margin:12vh auto;padding:0 1.5rem;font:1.125rem/1.6 Georgia,serif}h1{font-weight:400;line-height:1.2}'
const STYLE_CSP = csp(`'sha256-${createHash('sha256').update(STYLE).digest('base64')}'`)
const escape = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)

function page(e: Refuse, set: string[]): Response {
  const address = (e.more as { address?: string }).address
  const [title, text] = address
    ? ['This account cannot edit the website yet', `<p>You signed in as <strong>${escape(address)}</strong>. That address is not on the list of people who may edit.</p><p>If it should be, please ask the person who looks after the church website to add exactly this address. Or perhaps you have another account?</p>`]
    : ['The sign-in did not work', `<p>${escape(e.message)}</p>`]
  return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${title}</title><style>${STYLE}</style></head><body><main><h1>${title}</h1>${text}<p><a href="/api/login">${address ? 'Choose another account' : 'Try again'}</a></p></main></body></html>`, {
    status: e.status,
    headers: [['Content-Type', 'text/html; charset=utf-8'], ['Content-Security-Policy', STYLE_CSP], ...set.map(c => ['Set-Cookie', c] as [string, string])],
  })
}
