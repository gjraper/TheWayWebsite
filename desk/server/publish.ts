/**
 * What the Desk does with the words: read them, publish changes, show the history, undo.
 * The same for every store. Nothing is written before it passed the rulebook (schema.ts) and
 * before it is certain that nobody else changed the same thing first.
 */
import { checkDoc, checkPost, docs, isSlug, post, type Post, type Problem, type ToConfirm } from '../../src/content/schema.ts'
import { merge, summary } from '../src/lib/change.ts'
import { checkPostToday } from '../src/lib/post.ts'
import { Fault, Refuse, log } from './errors.ts'
import { TO_CONFIRM, gitId, inOrder, pathOf, refOf, write } from './files.ts'
import { inspect } from './image.ts'
import { makeMessage, plain, readMessage, type Touched } from './message.ts'
import { DESK_EMAIL, type Entry, type Files, type State, type Store, type Write } from './store.ts'
import { follow, restore, sameSpot, type Pages } from './toConfirm.ts'
import { LIMITS, type Change, type Content, type Failure, type HistoryItem, type Ref } from './types.ts'

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const parse = (files: Files, path: string): any => { const t = files.get(path)?.text; return t === undefined ? undefined : JSON.parse(t) }
const pages = (files: Files): Pages => id => parse(files, pathOf({ kind: 'doc', id }) ?? '')
const questions = (files: Files): ToConfirm[] => parse(files, TO_CONFIRM) ?? []
const idOf = (put: Write['put']) => (put === null ? null : typeof put === 'string' || put instanceof Uint8Array ? gitId(put) : put.id)
const picturesIn = (text = '') => [...text.matchAll(/\/images\/blog\/([a-z0-9-]{1,80}\.(?:webp|jpg))/g)].map(m => pathOf({ kind: 'image', name: m[1]! })!)

/** A page or post by the name an editor knows. */
function titleOf(ref: Ref, files: Files): string {
  if (ref.kind === 'doc') return docs.find(d => d.id === ref.id)!.title
  if (ref.kind === 'image') return 'Photograph'
  try { return plain(parse(files, pathOf(ref)!).title) || ref.slug } catch { return ref.slug }
}

/* --- Read -------------------------------------------------------------------------------------- */

export async function content(store: Store): Promise<Content> {
  const { head, files } = await store.read()
  const out: Content = { head, docs: {}, posts: [], toConfirm: { base: files.get(TO_CONFIRM)?.id ?? null, value: questions(files) } }
  for (const d of docs) {
    const path = pathOf({ kind: 'doc', id: d.id })!
    if (!files.has(path)) throw new Fault(`${path} is missing`)
    out.docs[d.id] = { base: files.get(path)!.id, value: parse(files, path) }
  }
  for (const [path, f] of files) {
    const ref = refOf(path)
    if (ref?.kind !== 'post') continue
    try { out.posts.push({ slug: ref.slug, base: f.id, value: JSON.parse(f.text!) as Post }) } catch { log('content', new Fault(`${path} cannot be read`)) }
  }
  out.posts.sort((a, b) => (a.value.date < b.value.date ? 1 : a.value.date > b.value.date ? -1 : a.slug < b.slug ? -1 : 1))
  return out
}

/* --- Publish ----------------------------------------------------------------------------------- */

interface Wanted { changes: (Change & { path: string; text: string | null })[]; images: Map<string, Uint8Array>; confirmed: string[][] }

/** The request, checked as far as possible without knowing what is on the website now. */
function wanted(body: unknown): Wanted {
  const wrong = () => new Refuse(400, 'The Desk could not read this request. Please reload the page and try again.')
  if (!isObject(body)) throw wrong()
  const { changes = [], images = [], confirmed = [] } = body
  if (!Array.isArray(changes) || !Array.isArray(images) || !Array.isArray(confirmed)) throw wrong()
  if (changes.length > LIMITS.changes) throw new Refuse(413, `Please publish at most ${LIMITS.changes} changes at a time.`)
  if (images.length > LIMITS.images) throw new Refuse(413, `Please publish at most ${LIMITS.images} photographs at a time.`)
  if (confirmed.length > LIMITS.confirmed || !confirmed.every(at => Array.isArray(at) && at.length > 0 && at.length <= 12 && at.every(k => typeof k === 'string' && k.length <= 80))) throw wrong()

  const problems: NonNullable<Failure['problems']> = []
  const pictures = new Map<string, { width: number; height: number }>()
  const out: Wanted = { changes: [], images: new Map(), confirmed }

  for (const i of images) {
    if (!isObject(i) || typeof i.name !== 'string' || typeof i.data !== 'string') throw wrong()
    const path = pathOf({ kind: 'image', name: i.name })
    if (!path || out.images.has(path) || !/^[A-Za-z0-9+/]+={0,2}$/.test(i.data)) throw wrong()
    const bytes = new Uint8Array(Buffer.from(i.data, 'base64'))
    const say = (message: string) => problems.push({ kind: 'image', name: i.name as string, at: [], message })
    if (bytes.length > LIMITS.imageBytes) { say('This photograph is too large. Please choose a smaller one.'); continue }
    const found = inspect(bytes)
    if (typeof found === 'string') { say(found); continue }
    if (!path.endsWith(`.${found.type}`)) { say('This photograph has the wrong kind of name. Please add it again.'); continue }
    out.images.set(path, bytes); pictures.set(path, found)
  }

  const seen = new Set<string>(), used = new Set<string>()
  for (const c of changes) {
    if (!isObject(c)) throw wrong()
    const ref: Ref | null = c.kind === 'doc' && typeof c.id === 'string' ? { kind: 'doc', id: c.id } : c.kind === 'post' && isSlug(c.slug) ? { kind: 'post', slug: c.slug } : null
    const path = ref && pathOf(ref)
    if (!ref || !path || seen.has(path)) throw wrong()
    seen.add(path)
    const isNew = c.kind === 'post' && c.base === null
    if (!isNew && (typeof c.base !== 'string' || !/^[0-9a-f]{40}$/.test(c.base))) throw wrong()
    if (ref.kind === 'post' && c.value === null) {
      if (isNew) throw wrong()
      out.changes.push({ ...ref, base: c.base as string, value: null, path, text: null }); continue
    }
    const found: Problem[] = ref.kind === 'doc' ? checkDoc(ref.id, c.value) : checkPostToday(c.value)
    const image = ref.kind === 'post' && !found.length ? (c.value as Post).image : undefined
    if (image) {
      const at = picturesIn(image.src)[0]!, real = pictures.get(at)
      used.add(at)
      if (real && (real.width !== image.width || real.height !== image.height)) found.push({ at: ['image'], message: 'Please add the photograph again.' })
    }
    // One by one, and not all: there can be more than a function takes at once.
    for (const p of found.slice(0, 100)) problems.push({ ...ref, ...p })
    if (found.length) continue
    const value = inOrder(ref.kind === 'doc' ? docs.find(d => d.id === ref.id)!.fields : post.fields, c.value)
    out.changes.push({ ...ref, base: c.base as string, value, path, text: write(value) })
  }
  for (const path of out.images.keys()) if (!problems.length && !used.has(path)) problems.push({ kind: 'image', name: path.split('/').at(-1)!, at: [], message: 'This photograph is not part of a post. Please add it to a post first.' })
  if (problems.length) throw new Refuse(422, 'Some of this cannot be published yet. Please look at the marked places.', { problems })
  return out
}

interface Plan { writes: Write[]; what: string[]; /** All files as they will be. */ next: Files }

/** The files to write, given what is on the website now. Refuses if somebody else was first. */
function plan(now: State, want: Wanted): Plan {
  const writes: Write[] = [], what: string[] = [], conflicts: NonNullable<Failure['conflicts']> = []
  const next: Files = new Map(now.files)
  const put = (path: string, value: string | Uint8Array | null) => {
    if (idOf(value) === (next.get(path)?.id ?? null)) return
    writes.push({ path, put: value })
    if (value === null) next.delete(path)
    else next.set(path, { id: gitId(value), text: typeof value === 'string' ? value : undefined })
  }

  const released: string[] = []
  for (const c of want.changes) {
    const there = now.files.get(c.path)
    // Already exactly so: sent twice, or only written with other spaces.
    if (there ? c.text !== null && write(JSON.parse(there.text!)) === c.text : c.text === null) continue
    if ((there?.id ?? null) !== c.base) { const ref = refOf(c.path)!; conflicts.push({ ...ref, title: titleOf(ref, there ? now.files : new Map()) }); continue }
    if (c.kind === 'post') released.push(...picturesIn(there?.text))
    const before = c.kind === 'post' && c.text === null ? titleOf(c, now.files) : ''
    put(c.path, c.text)
    what.push(c.kind === 'doc' ? titleOf(c, next) : before ? `Blog post taken down: ${before}` : `Blog: ${titleOf(c, next)}`)
  }
  if (conflicts.length) throw new Refuse(409, 'Someone else changed the same thing just before you. Nothing was published. Please look at their version first.', { conflicts })

  // Pictures: a new one never replaces another, a post never points at a missing one, and one no post uses any more goes too.
  for (const [path, bytes] of want.images) {
    if (next.has(path) && next.get(path)!.id !== gitId(bytes)) throw new Refuse(422, 'Some of this cannot be published yet. Please look at the marked places.', { problems: [{ kind: 'image', name: path.split('/').at(-1)!, at: [], message: 'Another photograph has this name already. Please add yours again.' }] })
    put(path, bytes)
  }
  for (const c of want.changes) if (c.kind === 'post' && c.value) for (const p of picturesIn((c.value as Post).image?.src)) {
    if (!next.has(p)) throw new Refuse(422, 'Some of this cannot be published yet. Please look at the marked places.', { problems: [{ kind: 'post', slug: c.slug, at: ['image'], message: 'Please add the photograph again.' }] })
  }
  const needed = picturesNeeded(next)
  for (const p of released) if (next.has(p) && !needed.has(p)) put(p, null)

  // The open questions.
  const open = questions(now.files), left = open.filter(q => !want.confirmed.some(at => sameSpot(at, q.at)))
  if (left.length < open.length) for (const id of new Set(open.filter(q => !left.includes(q)).map(q => q.at[0]!))) {
    const title = docs.find(d => d.id === id)?.title ?? 'Open questions'
    if (!what.includes(title)) what.push(`Confirmed: ${title}`)
  }
  const changed = new Set(want.changes.flatMap(c => (c.kind === 'doc' && writes.some(w => w.path === c.path) ? [c.id] : [])))
  const after = follow(left, changed, pages(now.files), pages(next))
  if (JSON.stringify(after) !== JSON.stringify(open)) put(TO_CONFIRM, write(after))
  return { writes, what, next }
}

/** What changed in the words, made here from both versions: the browser has no say in it. */
function details(now: Files, { writes, what, next }: Plan): string[] {
  try {
    return writes.flatMap(({ path }) => {
      const ref = refOf(path)
      if (!ref || ref.kind === 'image') return []
      const doc = ref.kind === 'doc' ? docs.find(d => d.id === ref.id)! : post
      return summary(doc, parse(now, path), parse(next, path)).map(d => (what.length > 1 ? `${titleOf(ref, next)}, ${d}` : d))
    })
  } catch (e) { log('details', e); return [] } // Only a help for the reader: never a reason not to publish.
}

/** Every picture a post uses. */
const picturesNeeded = (files: Files) => new Set([...files].flatMap(([path, f]) => (refOf(path)?.kind === 'post' ? picturesIn(f.text) : [])))

/** Try again when something unrelated was published in the meantime; `make` refuses when it was not unrelated. */
async function save(store: Store, who: string, make: (now: State) => Plan): Promise<{ commit: string }> {
  for (let n = 0; n < 4; n++) {
    const now = await store.read()
    const made = make(now), { writes, what } = made
    if (!writes.length) return { commit: now.head }
    const files: Touched[] = writes.map(w => ({ path: w.path, before: now.files.get(w.path)?.id ?? null, after: idOf(w.put) }))
    const commit = await store.commit(now.head, writes, makeMessage(what, details(now.files, made), files), who)
    if (commit) return { commit }
  }
  throw new Refuse(503, 'The website is being changed by several people at the moment. Please try again in a minute.')
}

export function publish(store: Store, who: string, body: unknown) {
  const want = wanted(body)
  if (!want.changes.length && !want.confirmed.length) throw new Refuse(400, 'There is nothing to publish.')
  return save(store, who, now => plan(now, want))
}

/* --- History and undo --------------------------------------------------------------------------- */

const own = (e: Entry) => (e.email === DESK_EMAIL ? readMessage(e.message) : null)
const byTheDesk = 'This change can no longer be undone here.'

export async function history(store: Store): Promise<HistoryItem[]> {
  const [entries, now] = await Promise.all([store.log(), store.read()])
  return entries.flatMap(e => {
    const m = own(e)
    if (!m) return []
    const words = m.files.filter(f => f.path !== TO_CONFIRM)
    // A page that changed again can often be joined; whether it can is only known once somebody tries.
    const canUndo = (words.length ? words : m.files).every((f) => {
      const id = now.files.get(f.path)?.id ?? null
      return id === f.after || (id !== f.before && refOf(f.path)?.kind === 'doc')
    })
    return [{ id: e.id, when: e.when, who: e.who, what: m.what, details: m.details, canUndo }]
  }).slice(0, 50)
}

/**
 * Put back what that commit changed. A page that somebody changed again since keeps those later changes;
 * only when they touched the same words is it refused. A post or a picture must be as the commit left it.
 */
export async function undo(store: Store, who: string, id: unknown) {
  if (typeof id !== 'string' || !/^[0-9a-f]{40}$/.test(id)) throw new Refuse(400, 'The Desk could not read this request. Please reload the page and try again.')
  // Only what the history shows. What was changed is read from the commits themselves, not from the message.
  const entry = (await store.log()).find(e => e.id === id), m = entry && own(entry)
  if (!entry || !m) throw new Refuse(404, byTheDesk)
  const before = (await store.read(entry.parent)).files, after = (await store.read(id)).files
  const differ = (a: Files, b: Files, p: string) => a.get(p)?.id !== b.get(p)?.id
  const touched = [...new Set([...before.keys(), ...after.keys()])].filter(p => differ(before, after, p))
  const words = touched.filter(p => p !== TO_CONFIRM)

  const what = m.what.map(w => (w.startsWith('Undone: ') ? w.replace('Undone: ', 'Put back: ') : `Undone: ${w.replace(/^Put back: /, '')}`))

  return save(store, who, now => {
    const joined = new Map<string, string>()
    const later = (words.length ? words : touched).filter((p) => {
      if (!differ(after, now.files, p)) return false
      const ref = refOf(p), [was, then, there] = [after, before, now.files].map(f => parse(f, p))
      if (ref?.kind !== 'doc' || !was || !then || !there) return true
      const { fields } = docs.find(d => d.id === ref.id)!, r = merge(fields, was, then, there)
      if (!r.clashes.length) joined.set(p, write(inOrder(fields, r.value)))
      return r.clashes.length > 0
    })
    if (later.length || !touched.length) {
      const refs = later.flatMap(p => { const ref = refOf(p); return ref ? [{ ...ref, title: titleOf(ref, now.files.has(p) ? now.files : before) }] : [] })
      throw new Refuse(409, 'The same words were changed again later, so this cannot be undone here any more. Nothing was changed. Please change them by hand.', { conflicts: refs })
    }
    const writes: Write[] = [], next: Files = new Map(now.files)
    const back = (path: string) => {
      const text = joined.get(path)
      if (text !== undefined) {
        if (gitId(text) === next.get(path)?.id) return
        writes.push({ path, put: text }); next.set(path, { id: gitId(text), text })
        return
      }
      const old = before.get(path)
      writes.push({ path, put: old ? { id: old.id } : null })
      if (old) next.set(path, old)
      else next.delete(path)
    }
    for (const p of words) if (refOf(p)?.kind !== 'image') back(p)
    // The rulebook may have become stricter since.
    for (const { path } of writes) {
      const ref = refOf(path)!
      if (next.has(path) && (ref.kind === 'doc' ? checkDoc(ref.id, parse(next, path)) : checkPost(parse(next, path))).length) throw new Refuse(409, 'The older version no longer fits the website. Please make the change by hand.')
    }
    const needed = picturesNeeded(next)
    for (const p of words) if (refOf(p)?.kind === 'image' && (before.has(p) || !needed.has(p))) back(p)
    for (const p of needed) if (!next.has(p) && before.has(p)) back(p)

    const list = restore(questions(now.files), questions(before), questions(after), { now: pages(now.files), before: pages(before), after: pages(after), next: pages(next) })
    if (JSON.stringify(list) !== JSON.stringify(questions(now.files))) writes.push({ path: TO_CONFIRM, put: write(list) })
    if (!writes.length) throw new Refuse(409, 'This is undone already.')
    return { writes, what, next }
  })
}
