/** Stand-ins for Google and GitHub, and a website with made-up words. No test talks to the internet. */
import { createHash } from 'node:crypto'
import { SignJWT, exportJWK, generateKeyPair, type JWTPayload } from 'jose'
import { docs, type Field } from '../../../src/content/schema'
import { createDesk } from '../../server/app'
import type { Config } from '../../server/config'
import { gitId, write } from '../../server/files'
import { github } from '../../server/github'
import { google } from '../../server/google'

export const DESK = 'https://desk.example', SITE = 'https://website.example', CLIENT = 'test.apps.googleusercontent.com'
export const EDITOR = { name: 'Test Editor', email: 'editor@example.com' }

/* --- Words ------------------------------------------------------------------------------------------ */

/** A valid value for any part of the rulebook. */
export function sample(fields: Field[], n = ''): any {
  const one = (f: Field): unknown => {
    switch (f.type) {
      case 'text': return f.key === 'id' ? `event-${n || 0}` : `${f.label.slice(0, (f.max ?? 120) - 3)}${n}`
      case 'long': case 'markdown': return `${f.label}${n}.`
      case 'url': return `https://${f.hosts?.[0] ?? 'example.com'}/made-up`
      case 'date': return '2026-12-06'
      case 'time': return f.key === 'start' ? '09:00' : '10:30'
      case 'choice': return f.options[0]!.value
      case 'switch': return false
      case 'texts': return ['one', 'two', 'three'].map(t => `${f.item} ${t}`)
      case 'group': return sample(f.fields, n)
      case 'list': return ['1', '2', '3'].map(i => sample(f.fields, i))
      default: return undefined
    }
  }
  return Object.fromEntries(fields.filter(f => !f.optional).map(f => [f.key, one(f)]))
}
export const words = (id: string) => sample(docs.find(d => d.id === id)!.fields)
export const aPost = (more: object = {}) => ({ title: 'Hope & Light', date: '2026-12-20', author: 'Test Editor', summary: 'A made-up post.', body: 'Hello.\n\n**Bold** words.', ...more })

export function website(more: Record<string, string> = {}): Record<string, string> {
  return {
    'README.md': 'Not for the Desk.',
    ...Object.fromEntries(docs.map(d => [`src/content/data/${d.id}.json`, write(words(d.id))])),
    'src/content/data/to-confirm.json': '[]\n',
    ...more,
  }
}

/* --- Pictures: the smallest files with the right parts ------------------------------------------------- */

const bytes = (...parts: (string | number[] | Uint8Array)[]) => new Uint8Array(Buffer.concat(parts.map(p => (typeof p === 'string' ? Buffer.from(p, 'latin1') : Buffer.from(p)))))
const le = (n: number, size: number) => Array.from({ length: size }, (_, i) => (n >> (8 * i)) & 255)
const chunk = (name: string, data: Uint8Array) => bytes(name, le(data.length, 4), data, data.length % 2 ? [0] : [])
export function webp(width = 40, height = 30, extra: [string, string][] = [], fill = 0): Uint8Array {
  const image = chunk('VP8 ', bytes([0x10, 0, 0, 0x9d, 1, 0x2a], le(width, 2), le(height, 2), Array(20).fill(fill)))
  const canvas = extra.length ? chunk('VP8X', bytes([0, 0, 0, 0], le(width - 1, 3), le(height - 1, 3))) : bytes()
  const body = bytes('WEBP', canvas, image, ...extra.map(([name, text]) => chunk(name, bytes(text))))
  return bytes('RIFF', le(body.length, 4), body)
}
const part = (mark: number, data: Uint8Array) => bytes([0xff, mark, (data.length + 2) >> 8, (data.length + 2) & 255], data)
export function jpeg(width = 40, height = 30, extra: [number, string][] = [], after = ''): Uint8Array {
  return bytes([0xff, 0xd8], part(0xe0, bytes('JFIF\0', Array(9).fill(0))), ...extra.map(([mark, text]) => part(mark, bytes(text))),
    part(0xc0, bytes([8, height >> 8, height & 255, width >> 8, width & 255, 1, 1, 0x11, 0])), part(0xda, bytes([1, 1, 0, 0, 63, 0])), [1, 2, 0xff, 0, 3, 0xff, 0xd0, 4], [0xff, 0xd9], after)
}
export const base64 = (b: Uint8Array | string) => Buffer.from(b as Uint8Array).toString('base64')
export const image = (name: string, alt = 'Candles in a window') => ({ src: `/images/blog/${name}`, width: 40, height: 30, alt })

/* --- GitHub --------------------------------------------------------------------------------------------- */

interface Commit { tree: string; parents: string[]; message: string; author: { name: string; email: string; date: string }; committer: object }

/** A git repository in memory, behind the few calls the Desk makes. */
export function fakeGitHub(start: Record<string, string>) {
  const blobs = new Map<string, Buffer>(), trees = new Map<string, Map<string, string>>(), commits = new Map<string, Commit>()
  const calls: { method: string; path: string; body: any; headers: Headers }[] = []
  const sha = (v: unknown) => createHash('sha1').update(JSON.stringify(v) + commits.size).digest('hex')
  const blob = (b: Buffer) => { const id = gitId(b); blobs.set(id, b); return id }
  const tree = (files: Map<string, string>) => { const id = sha([...files]); trees.set(id, files); return id }
  const add = (c: Commit) => { const id = sha(c); commits.set(id, c); return id }
  const someone = { name: 'Someone', email: 'someone@example.com', date: '2026-12-01T10:00:00Z' }
  const repo = {
    calls, commits,
    head: '',
    /** Called just before the branch moves: the place for somebody else to be faster. */
    before: undefined as (() => void) | undefined,
    protected: false,
    files: (commit?: string): Map<string, Buffer> => new Map([...trees.get(commits.get(commit ?? repo.head)!.tree)!].map(([p, id]) => [p, blobs.get(id)!])),
    text: (path: string): string | undefined => repo.files().get(path)?.toString('utf8'),
    json: (path: string): any => JSON.parse(repo.text(path)!),
    id: (path: string): string | null => trees.get(commits.get(repo.head)!.tree)!.get(path) ?? null,
    /** A commit made without the Desk. */
    push(changes: Record<string, string | null>, message = 'By hand', author = someone): string {
      const files = new Map(repo.head ? trees.get(commits.get(repo.head)!.tree)! : [])
      for (const [p, t] of Object.entries(changes)) if (t === null) files.delete(p); else files.set(p, blob(Buffer.from(t)))
      repo.head = add({ tree: tree(files), parents: repo.head ? [repo.head] : [], message, author, committer: author })
      return repo.head
    },
    fetch: (async (input: string, init: RequestInit = {}) => {
      const url = new URL(input), method = init.method ?? 'GET', path = url.pathname.replace('/repos/example/website', '')
      const body = init.body ? JSON.parse(String(init.body)) : undefined
      calls.push({ method, path, body, headers: new Headers(init.headers) })
      const ok = (v: unknown, status = 200) => Response.json(v, { status })
      const is = /^\/git\/(?:commits|blobs)\/([0-9a-f]{40})$/.exec(path)?.[1]
      if (url.host !== 'api.github.com' || !new Headers(init.headers).get('authorization')) return ok({}, 401)
      if (path === '/git/ref/heads/main') return ok({ object: { sha: repo.head } })
      if (path === '/graphql') {
        const read = (expression: string) => {
          const [commit, dir] = expression.split(':') as [string, string]
          const entries = [...trees.get(commits.get(commit)!.tree)!].filter(([p]) => p.startsWith(`${dir}/`)).map(([p, oid]) => ({ name: p.slice(dir.length + 1), type: 'blob', oid, object: { text: blobs.get(oid)!.toString('utf8'), isTruncated: false } }))
          return entries.length ? { entries } : null
        }
        const { data, blog, images } = body.variables
        return ok({ data: { repository: { data: read(data), blog: read(blog), images: read(images) } } })
      }
      if (method === 'GET' && path.startsWith('/git/commits/')) return ok({ tree: { sha: commits.get(is!)!.tree } })
      if (method === 'GET' && path.startsWith('/git/blobs/')) return ok({ content: blobs.get(is!)!.toString('base64') })
      if (path === '/git/blobs') return ok({ sha: blob(Buffer.from(body.content, body.encoding)) }, 201)
      if (path === '/git/trees') {
        const files = new Map(trees.get(body.base_tree))
        for (const t of body.tree) {
          if (t.sha === null) { if (!files.delete(t.path)) return ok({}, 422) } else if (t.sha && !blobs.has(t.sha)) return ok({}, 422)
          else files.set(t.path, t.sha ?? blob(Buffer.from(t.content)))
        }
        return ok({ sha: tree(files) }, 201)
      }
      if (path === '/git/commits') return ok({ sha: add(body) }, 201)
      if (method === 'PATCH' && path === '/git/refs/heads/main') {
        const go = repo.before; repo.before = undefined; go?.()
        if (repo.protected || body.force || commits.get(body.sha)!.parents[0] !== repo.head) return ok({}, 422)
        repo.head = body.sha
        return ok({ object: { sha: body.sha } })
      }
      if (path === '/commits') {
        const out = []
        for (let id: string | undefined = repo.head; id; id = commits.get(id)!.parents[0]) { const c = commits.get(id)!; out.push({ sha: id, parents: c.parents.map(sha => ({ sha })), commit: { message: c.message, author: c.author } }) }
        return ok(out)
      }
      const [, a, b] = /^\/compare\/([0-9a-f]{40})\.\.\.([0-9a-f]{40})$/.exec(path) ?? []
      if (a && b) {
        for (let id: string | undefined = b; id; id = commits.get(id)?.parents[0]) if (id === a) return ok({ status: a === b ? 'identical' : 'ahead' })
        return ok({ status: 'diverged' })
      }
      return ok({}, 404)
    }) as unknown as typeof fetch,
  }
  repo.push(start, 'The website')
  return repo
}

/* --- Google ----------------------------------------------------------------------------------------------- */

export async function fakeGoogle() {
  const keys = await generateKeyPair('RS256'), others = await generateKeyPair('RS256')
  const jwk = { ...(await exportJWK(keys.publicKey)), kid: 'one', alg: 'RS256', use: 'sig' }
  const g = {
    /** What the next token says, on top of what is right. */
    claims: {} as JWTPayload,
    forged: false,
    /** Another token altogether. */
    token: undefined as string | undefined,
    nonce: '',
    asked: [] as URLSearchParams[],
    fetch: (async (input: string | URL, init: RequestInit = {}) => {
      if (String(input) === 'https://www.googleapis.com/oauth2/v3/certs') return Response.json({ keys: [jwk] })
      if (String(input) !== 'https://oauth2.googleapis.com/token') return new Response(null, { status: 404 })
      g.asked.push(new URLSearchParams(String(init.body)))
      const now = Math.floor(Date.now() / 1000)
      const claims = { iss: 'https://accounts.google.com', aud: CLIENT, sub: '1', iat: now, exp: now + 3600, nonce: g.nonce, email: EDITOR.email, email_verified: true, hd: 'example.com', name: EDITOR.name, ...g.claims }
      return Response.json({ id_token: g.token ?? await new SignJWT(claims).setProtectedHeader({ alg: 'RS256', kid: 'one' }).sign((g.forged ? others : keys).privateKey) })
    }) as typeof fetch,
  }
  return g
}

/* --- The whole Desk ------------------------------------------------------------------------------------------ */

export async function setUp(files = website()) {
  const repo = fakeGitHub(files), goog = await fakeGoogle()
  const config: Config = { deskUrl: DESK, siteUrl: SITE, secret: 'test-secret-0123456789-abcdefghijklmnopqrstuvwxyz', editors: [EDITOR.email] }
  const site = { version: '{}' }
  const desk = createDesk({
    config,
    store: github({ token: 'github_pat_test', repo: 'example/website', branch: 'main', fetch: repo.fetch }),
    auth: google({ id: CLIENT, secret: 'made-up', deskUrl: DESK, fetch: goog.fetch }),
    fetch: (async () => new Response(site.version)) as unknown as typeof fetch,
  })
  let session = ''
  const jar = (r: Response) => r.headers.getSetCookie().map(c => c.split(';')[0]!)
  const get = (path: string, headers: Record<string, string> = {}) => desk(new Request(DESK + path, { headers: { cookie: session, ...headers } }))
  const send = (path: string, body: unknown, headers: Record<string, string> = {}) =>
    desk(new Request(DESK + path, { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body), headers: { 'content-type': 'application/json', origin: DESK, cookie: session, ...headers } }))
  /** To Google and back. */
  async function signIn(to = '/', change: (back: URL) => void = () => {}) {
    const out = await get(`/api/login?to=${encodeURIComponent(to)}`), there = new URL(out.headers.get('location')!)
    goog.nonce = there.searchParams.get('nonce')!
    const back = new URL(`${DESK}/api/callback?code=abc&state=${there.searchParams.get('state')}`), cookie = jar(out)[0]!
    change(back)
    const answer = await get(back.pathname + back.search, { cookie })
    session = jar(answer).find(c => c.startsWith('__Host-desk-session=')) ?? ''
    return { there, back, cookie, answer }
  }
  /** Change a page and publish it. */
  const publishDoc = async (id: string, change: (v: any) => void, more: object = {}) => {
    const path = `src/content/data/${id}.json`, value = repo.json(path)
    change(value)
    return send('/api/publish', { changes: [{ kind: 'doc', id, base: repo.id(path), value }], images: [], confirmed: [], ...more })
  }
  const publishPost = (slug: string, value: unknown, images: object[] = [], base = repo.id(`src/content/blog/${slug}.json`)) =>
    send('/api/publish', { changes: [{ kind: 'post', slug, base, value }], images, confirmed: [] })
  return { desk, repo, goog, config, site, get, send, signIn, publishDoc, publishPost, cookie: () => session, setCookie: (c: string) => { session = c } }
}
