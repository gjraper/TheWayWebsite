/**
 * Trying the Desk on your own computer: `npm run dev` in desk/, no accounts or keys needed.
 *
 * The same server as on Vercel, but signed in as a made-up editor, and "publish" changes the files
 * of this working copy. It never makes a git commit; the history lasts until the server stops.
 * DESK_CONTENT_DIR=/some/copy points it at another copy of the repository.
 *
 * This file is only ever loaded by vite.config.ts, for the dev server. It is not in what is deployed
 * (rule 10), and tests/server/build.test.ts looks for the marker below to be sure.
 */
import { createHash, randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Plugin } from 'vite'
import { createDesk } from './server/app.ts'
import { Fault, log } from './server/errors.ts'
import { BLOG, DATA, IMAGES, gitId, writable } from './server/files.ts'
import type { Auth } from './server/google.ts'
import { send, toRequest } from './server/node.ts'
import { DESK_EMAIL, type Entry, type Files, type State, type Store } from './server/store.ts'

export const LOCAL_ONLY = 'desk-local-sign-in'
const TEST_EDITOR = { name: 'Test Editor', email: 'editor@example.com' }

/** The words in a folder that looks like this repository. */
export function fileStore(root: string): Store {
  const pictures = new Map<string, Uint8Array>(), states = new Map<string, Files>(), entries: Entry[] = []
  const sha = (s: string) => createHash('sha1').update(s).digest('hex')

  function now(): State {
    const files: Files = new Map()
    for (const dir of [DATA, BLOG, IMAGES]) for (const name of existsSync(join(root, dir)) ? readdirSync(join(root, dir)).sort() : []) {
      const path = `${dir}/${name}`
      if (!writable(path)) continue
      const bytes = new Uint8Array(readFileSync(join(root, path))), id = gitId(bytes)
      pictures.set(id, bytes)
      files.set(path, { id, text: dir === IMAGES ? undefined : Buffer.from(bytes).toString('utf8') })
    }
    // Named after what is in it, so a change made in an editor beside the Desk counts as "somebody else".
    const head = sha([...files].map(([p, f]) => `${p} ${f.id}`).join('\n'))
    states.set(head, files)
    return { head, files }
  }

  return {
    async read(commit) {
      if (!commit) return now()
      const files = states.get(commit)
      if (!files) throw new Fault('this version is no longer in memory')
      return { head: commit, files }
    },
    async commit(parent, writes, message, author) {
      if (now().head !== parent) return null
      if (writes.some(w => !writable(w.path))) throw new Fault('refused to write outside the content folders')
      for (const { path, put } of writes) {
        const file = join(root, path)
        if (put === null) { rmSync(file); continue }
        mkdirSync(dirname(file), { recursive: true })
        writeFileSync(file, typeof put === 'string' || put instanceof Uint8Array ? put : pictures.get(put.id)!)
      }
      const when = new Date().toISOString(), id = sha(`${parent} ${when} ${entries.length} ${message}`)
      states.set(id, now().files)
      entries.unshift({ id, parent, when, who: author, email: DESK_EMAIL, message })
      return id
    },
    log: async () => entries,
    picture: async id => pictures.get(id)!,
    contains: async () => true,
  }
}

/** Signs in the made-up editor at once, along the same way as Google: out, back, cookie. */
const localAuth = (): Auth => ({
  start: () => ({ url: `/api/callback?by=${LOCAL_ONLY}`, keep: {} }),
  finish: async () => TEST_EDITOR,
})

const LOOPBACK = /^(?:127\.0\.0\.1|::1|::ffff:127\.0\.0\.1)$/

export function deskOnThisComputer(root = process.env.DESK_CONTENT_DIR ?? fileURLToPath(new URL('..', import.meta.url))): Plugin {
  return {
    name: 'the-desk:local', apply: 'serve',
    config: () => ({ server: { host: 'localhost' } }),
    configureServer(server) {
      if (server.config.server.host !== 'localhost') throw new Error('The Desk without a real sign-in only runs on localhost. Leave out --host.')
      const desks = new Map<number, ReturnType<typeof createDesk>>()
      const store = fileStore(resolve(root)), secret = randomBytes(48).toString('base64')
      server.config.logger.info(`  The Desk changes the files in ${resolve(root)}`)
      server.middlewares.use(async (req, res, next) => {
        if (!/^\/(?:api|images\/blog)\//.test(req.url ?? '')) return next()
        if (!LOOPBACK.test(req.socket.remoteAddress ?? '')) { res.statusCode = 403; return res.end() }
        const port = req.socket.localPort!
        if (!desks.has(port)) desks.set(port, createDesk({
          store, auth: localAuth(),
          config: { deskUrl: `http://localhost:${port}`, siteUrl: process.env.SITE_URL ?? 'http://localhost:5199', secret, editors: [TEST_EDITOR.email], local: true },
        }))
        try { await send(await desks.get(port)!(toRequest(req, 'http')), res) } catch (e) { log('request', e); res.statusCode = 400; res.end() }
      })
    },
  }
}
