/**
 * The words on GitHub, through its API. The token may read and write the contents of this one
 * repository and nothing else. One publish is one commit, never forced.
 */
import { Fault, Refuse, log } from './errors.ts'
import { BLOG, DATA, IMAGES, writable } from './files.ts'
import { DESK_EMAIL, type Files, type State, type Store } from './store.ts'

const API = 'https://api.github.com'
const TREES = `query($owner: String!, $name: String!, $data: String!, $blog: String!, $images: String!) {
  repository(owner: $owner, name: $name) {
    data: object(expression: $data) { ... on Tree { entries { name type oid object { ... on Blob { text isTruncated } } } } }
    blog: object(expression: $blog) { ... on Tree { entries { name type oid object { ... on Blob { text isTruncated } } } } }
    images: object(expression: $images) { ... on Tree { entries { name type oid } } }
  }
}`
type Tree = { entries: { name: string; type: string; oid: string; object?: { text?: string | null; isTruncated?: boolean } }[] } | null

export function github(o: { token: string; repo: string; branch: string; fetch?: typeof fetch }): Store {
  const ask = o.fetch ?? fetch
  const [owner, name] = o.repo.split('/') as [string, string]
  const repo = `/repos/${owner}/${name}`
  const branch = o.branch.split('/').map(encodeURIComponent).join('/')
  // A commit never changes, so what was read of it stays true.
  const known = new Map<string, Files>()

  async function call(method: string, path: string, body?: unknown, allow: number[] = []): Promise<{ status: number; data: any }> {
    const label = `GitHub ${method} ${path.replace(repo, '').replace(/[0-9a-f]{40}/g, '…').split('?')[0]}`
    let r: Response, data: unknown
    try {
      r = await ask(API + path, {
        method, redirect: 'error', signal: AbortSignal.timeout(10_000), body: body === undefined ? undefined : JSON.stringify(body),
        headers: { Authorization: `Bearer ${o.token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'the-desk', ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
      })
      data = await r.json()
    } catch (e) { throw new Fault(`${label}: ${(e as Error).name}`) }
    if (r.status === 401) {
      log('GitHub', new Fault('the token has expired or was withdrawn. Make a new one: docs/DESK.md'))
      throw new Refuse(503, 'The Desk can no longer reach the website’s files. Nothing you wrote is lost. Please tell the person who looks after the church website.')
    }
    if (!r.ok && !allow.includes(r.status)) throw new Fault(`${label}: ${r.status}`)
    return { status: r.status, data }
  }
  const head = async (): Promise<string> => (await call('GET', `${repo}/git/ref/heads/${branch}`)).data.object.sha

  return {
    async read(commit?: string): Promise<State> {
      const at = commit ?? await head()
      let files = known.get(at)
      if (!files) {
        const { data } = await call('POST', '/graphql', { query: TREES, variables: { owner, name, data: `${at}:${DATA}`, blog: `${at}:${BLOG}`, images: `${at}:${IMAGES}` } })
        if (data.errors?.length || !data.data?.repository) throw new Fault('GitHub could not read the files')
        const trees = data.data.repository as Record<'data' | 'blog' | 'images', Tree>
        files = new Map()
        for (const [dir, tree] of [[DATA, trees.data], [BLOG, trees.blog], [IMAGES, trees.images]] as const) for (const e of tree?.entries ?? []) {
          const path = `${dir}/${e.name}`
          if (e.type !== 'blob' || !writable(path)) continue
          if (dir !== IMAGES && (typeof e.object?.text !== 'string' || e.object.isTruncated)) throw new Fault(`${path} is too large or not a text`)
          files.set(path, { id: e.oid, text: e.object?.text ?? undefined })
        }
        known.set(at, files)
        if (known.size > 8) known.delete(known.keys().next().value!)
      }
      return { head: at, files }
    },

    async commit(parent, writes, message, author) {
      const wrong = writes.find(w => !writable(w.path))
      if (wrong) throw new Fault('refused to write outside the content folders')
      const base = (await call('GET', `${repo}/git/commits/${parent}`)).data.tree.sha
      const tree = await Promise.all(writes.map(async ({ path, put }) => {
        const file = { path, mode: '100644', type: 'blob' }
        if (typeof put === 'string') return { ...file, content: put }
        if (put instanceof Uint8Array) return { ...file, sha: (await call('POST', `${repo}/git/blobs`, { content: Buffer.from(put).toString('base64'), encoding: 'base64' })).data.sha }
        return { ...file, sha: put && put.id } // null removes the file
      }))
      const { sha } = (await call('POST', `${repo}/git/trees`, { base_tree: base, tree })).data
      const person = { name: author, email: DESK_EMAIL, date: new Date().toISOString() }
      const made = (await call('POST', `${repo}/git/commits`, { message, tree: sha, parents: [parent], author: person, committer: person })).data.sha
      const moved = await call('PATCH', `${repo}/git/refs/heads/${branch}`, { sha: made, force: false }, [409, 422])
      if (moved.status === 200) return made
      if (await head() !== parent) return null
      throw new Fault(`GitHub does not let the Desk write to the branch (${moved.status})`)
    },

    async log() {
      const { data } = await call('GET', `${repo}/commits?sha=${encodeURIComponent(o.branch)}&path=src/content&per_page=100`)
      return data.filter((c: any) => c.parents.length === 1).map((c: any) => ({
        id: c.sha, parent: c.parents[0].sha, when: c.commit.author.date, who: c.commit.author.name, email: c.commit.author.email, message: c.commit.message,
      }))
    },

    picture: async id => new Uint8Array(Buffer.from((await call('GET', `${repo}/git/blobs/${id}`)).data.content, 'base64')),

    async contains(later, commit) {
      const { status, data } = await call('GET', `${repo}/compare/${commit}...${later}?per_page=1`, undefined, [404])
      return status === 200 && (data.status === 'ahead' || data.status === 'identical')
    },
  }
}
