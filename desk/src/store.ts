/**
 * Everything the screens share: who is signed in, what the website says now, and what this person
 * has changed but not published. A form writes straight into `kept`; what differs from the website
 * is a change, and it is saved in this browser, by person, until it is published.
 */
import { computed, reactive, toRaw, watch } from 'vue'
import { checkDoc, docs, isSlug, post as postDoc, slugify, type Doc, type Field, type Post, type Problem, type ToConfirm } from '../../src/content/schema'
import { todayIn } from '../../src/lib/calendar'
import { Refused, call, signInLink, whenExpired, type Content, type Past, type Sent, type Session, type User } from './api'
import { clone, diff, get, locate, merge, same, set, tidy, type Change, type Choice, type Clash, type Value } from './lib/change'
import { filled } from './lib/lists'
import { checkPostToday } from './lib/post'
import { dropPicture, getPicture, keepPicture, pictureNames, toBase64 } from './lib/picture'
import { endAfter, lasts } from './lib/span'
import { dateWords, fill, show, tokenValues, type EventValue } from './lib/words'

/** One page or post being edited: the version it began as, and the version it is now. */
export interface Entry { base: string | null; from: Value; value: Value; later?: boolean }
export interface Kept {
  docs: Record<string, Entry>
  /** By address; a post that is not published yet has a made-up key that starts with “~”. */
  posts: Record<string, Entry>
  /** Questions answered with “Yes, this is right”. */
  confirmed: string[][]
  /** An event being written, not on the calendar yet. */
  event?: EventValue
}
interface Live { commit: string; since: number; state: 'going' | 'live' }
interface Question { title: string; text: string; list?: string[]; options: { label: string; value: string; strong?: boolean }[] }

export const noKept = (): Kept => ({ docs: {}, posts: {}, confirmed: [] })

export const state = reactive({
  phase: 'starting' as 'starting' | 'signed-out' | 'ready' | 'failed',
  why: '',
  user: null as User | null,
  siteUrl: '',
  local: false,
  expired: false,
  /** This browser refused to save (private window, or full). */
  unsaved: false,
  /** Goes up when the work changed under an open screen (a second tab), so that it is drawn again. */
  turn: 0,
  /** A new event of mine that got another permanent name, by its old one: an open form follows it. */
  renamed: {} as Record<string, string>,
  content: null as Content | null,
  history: [] as Past[],
  kept: noKept(),
  live: null as Live | null,
  /** The day at the church. A laptop can stay open overnight. */
  today: todayIn(),
  /** Pictures on this device, by file name, as addresses an <img> can show. */
  pictures: {} as Record<string, string>,
  ask: null as (Question & { answer: (v?: string) => void }) | null,
})

/** Ask before something that is hard to take back. Resolves to the chosen value, or undefined. */
export const ask = (q: Question) => new Promise<string | undefined>(done => {
  state.ask = { ...q, answer: v => { state.ask = null; done(v) } }
})

/* --- Documents ----------------------------------------------------------------------------------- */

export const docOf = (id: string): Doc | undefined => docs.find(d => d.id === id)
const publishedPost = (key: string) => state.content!.posts.find(p => p.slug === key)
const emptyPost = (v: Post) => !v.title.trim() && !v.body.trim() && !v.summary.trim() && !v.image

/** The page to edit. It counts as changed only once it differs. */
export function openDoc(id: string): Entry {
  const now = state.content!.docs[id]!
  state.kept.docs[id] ??= { base: now.base, from: clone(toRaw(now.value)), value: clone(toRaw(now.value)) }
  return state.kept.docs[id]! // read again: this one is reactive, what `??=` gives is not
}
export function openPost(key: string): Entry | undefined {
  const now = publishedPost(key)
  if (now && !state.kept.posts[key]) state.kept.posts[key] = { base: now.base, from: clone(toRaw(now.value)), value: clone(toRaw(now.value)) }
  return state.kept.posts[key]
}
export function newPost(): string {
  const key = `~${Math.random().toString(36).slice(2, 10)}`
  state.kept.posts[key] = { base: null, from: null, value: { title: '', date: todayIn(), author: state.user!.name, summary: '', body: '' } }
  return key
}

/** A name that nobody uses yet: harvest-supper, then harvest-supper-2027, then harvest-supper-2. */
export function freeName(title: string, date: string, taken: (s: string) => boolean): string {
  const name = slugify(title) || 'untitled'
  for (const s of [name, `${name}-${date.slice(0, 4)}`]) if (isSlug(s) && !taken(s)) return s
  for (let n = 2; ; n++) if (!taken(`${name}-${n}`)) return `${name}-${n}`
}
export const eventName = (title: string, date: string, events: EventValue[]) =>
  freeName(title, date, s => s === 'all' || s === 'sunday-worship' || events.some(e => e.id === s))
/** The address a new post gets. */
export function postAddress(key: string): string {
  if (key[0] !== '~') return key
  const others = Object.keys(state.kept.posts).filter(k => k[0] === '~')
  const names: string[] = []
  // New posts get their addresses in the order they were begun, so two with the same title differ.
  for (const k of others) {
    const v: Post | null = state.kept.posts[k]!.value
    names.push(freeName(v?.title ?? '', v?.date ?? '', s => names.includes(s) || !!publishedPost(s)))
    if (k === key) break
  }
  return names.at(-1)!
}

/** The church facts as they will be, for the {tokens}. */
export const tokens = computed(() => tokenValues((state.kept.docs.church?.value ?? state.content!.docs.church!.value)))
export const eventsNow = computed(() => (state.kept.docs.events?.value ?? state.content!.docs.events!.value) as { sunday: { title: string; description: string; exceptions?: string[] }; events: EventValue[] })
/** Sunday worship as an event: its time and place are church facts. */
export const sundayEvent = computed<EventValue>(() => {
  const s = (state.kept.docs.church?.value ?? state.content!.docs.church!.value).service
  return { id: 'sunday-worship', ...eventsNow.value.sunday, date: '2026-12-06', start: s.start, end: s.end, location: '{address}', repeat: { freq: 'weekly' }, category: 'worship' }
})

/* --- A new event being written ---------------------------------------------------------------------- */

const eventList = docOf('events')!.fields.find(f => f.key === 'events') as Extract<Field, { type: 'list' }>
const blankEvent = (): EventValue => ({ id: '', title: '', date: '', location: '{address}', category: 'community' })
export const startEvent = () => { state.kept.event ??= blankEvent() }
const written = (e?: EventValue) => !!e && !same(tidy(eventList.fields, e), tidy(eventList.fields, blankEvent()))
/** It is waiting work from the first word on, although it is not on the calendar yet. */
export const newEvent = computed(() => (written(state.kept.event) ? state.kept.event : undefined))
/** What it still needs, checked as if it were on the calendar already. */
export const newEventProblems = computed<Problem[]>(() => {
  const e = state.kept.event
  if (!e) return []
  const id = e.title ? eventName(e.title, e.date, eventsNow.value.events) : 'new'
  return checkDoc('events', { ...state.content!.docs.events!.value as Value, events: [tidy(eventList.fields, { ...e, id })] })
    .filter(p => p.at[0] === 'events' && p.at.length > 1).map(p => ({ ...p, at: ['new', ...p.at.slice(2)] }))
})
/** Put it on the calendar, if it has everything it needs. */
export function addEvent(): EventValue | undefined {
  const e = newEvent.value
  if (!e || newEventProblems.value.length) return
  // The permanent name is made once, here. It stays when the title changes: people's phones know the event by it.
  const made: EventValue = tidy(eventList.fields, { ...e, id: eventName(e.title, e.date, eventsNow.value.events) })
  openDoc('events').value.events.push(made)
  delete state.kept.event
  return made
}
export async function throwAwayEvent(): Promise<boolean> {
  if (newEvent.value && !await ask({ title: 'Throw this event away?', text: 'It was never published, so nobody else has a copy of it.', options: [{ label: 'Yes, throw it away', value: 'yes', strong: true }] })) return false
  delete state.kept.event
  return true
}

/* --- What is not published yet --------------------------------------------------------------------- */

export interface Bundle {
  kind: 'doc' | 'post'
  key: string
  title: string
  entry: Entry
  value: Value
  changes: Change[]
  problems: Problem[]
  /** Set when the website moved on in the meantime and both changed the same words. */
  clashes?: Clash[]
  /** The post was taken down by someone else. */
  gone?: boolean
}

function bundle(kind: Bundle['kind'], key: string, entry: Entry): Bundle | undefined {
  const doc = kind === 'doc' ? docOf(key)! : postDoc
  const value = entry.value && tidy(doc.fields, entry.value)
  const title = kind === 'doc' ? doc.title : (entry.value ?? entry.from)?.title || 'A post without a title'
  const make = (changes: Change[], problems: Problem[] = []): Bundle => ({ kind, key, title, entry, value, changes, problems })
  if (kind === 'post' && !entry.from) {
    if (emptyPost(entry.value)) return
    const p = value as Post, count = p.body?.split(/\s+/).length ?? 0
    const words = [`${dateWords(p.date)}, by ${p.author}`, p.summary, p.image && show(postDoc.fields.find(f => f.key === 'image')!, p.image), count > 1 && `${count} words`].filter(Boolean).join('\n')
    return make([{ at: [], where: '', label: 'New post', kind: 'added', after: words, revert: () => {} }], checkPostToday(value))
  }
  if (!value) return make([{ at: [], where: '', label: 'Post taken down', kind: 'removed', before: entry.from.summary, revert: () => {} }])
  const from = tidy(doc.fields, entry.from)
  if (same(from, value) || same(from, tidy(doc.fields, filled(doc.fields, entry.value, entry.from)))) return
  const now = kind === 'doc' ? state.content?.docs[key] : publishedPost(key)
  const b = make(diff(doc.fields, from, value), kind === 'doc' ? checkDoc(key, value) : checkPostToday(value))
  if (!now) b.gone = true
  else if (now.base !== entry.base) b.clashes = merge(doc.fields, from, value, tidy(doc.fields, now.value)).clashes
  return b
}

export const bundles = computed<Bundle[]>(() => (state.content
  ? [...docs.map(d => [d.id, state.kept.docs[d.id]] as const).flatMap(([id, e]) => (e ? bundle('doc', id, e) : undefined) ?? []),
      ...Object.entries(state.kept.posts).flatMap(([key, e]) => bundle('post', key, e) ?? [])]
  : []))

/** Put one change back to what the website says. */
export function dropChange(b: Bundle, c: Change) {
  // “This answers the question” was said about the words that now go.
  for (const q of beside.value.get(c) ?? []) if (!pencilled(q.ask)) answer(q, false)
  if (b.changes.length === 1) return drop(b)
  let v = clone(b.value)
  c.revert(v)
  // An end that only moved along with its start goes back with it.
  const at = c.at.slice(0, -1), end = c.at.at(-1) === 'start' && b.changes.find(d => d.at.join('.') === [...at, 'end'].join('.'))
  if (end) {
    const both = clone(v), now = get(b.value, at)
    end.revert(both)
    const length = lasts(get(both, at).start, get(both, at).end)
    // (Emptied, because it would have been past midnight.)
    if (length && (now.end ? lasts(now.start, now.end) === length : now.start && !endAfter(now.start, length))) v = both
  }
  b.entry.value = v
}
export function drop(b: Bundle) {
  delete (b.kind === 'doc' ? state.kept.docs : state.kept.posts)[b.key]
}

/** The joined version has no stray spaces. The one just typed, before the next word, stays. */
const asTyped = (typed: Value, joined: Value): Value =>
  typeof joined === 'string' ? (typeof typed === 'string' && typed.trim() === joined ? typed : joined)
    : Array.isArray(joined) ? joined.map((v, i) => asTyped(typed?.[i], v))
      : joined && typeof joined === 'object' ? Object.fromEntries(Object.entries(joined).map(([k, v]) => [k, asTyped(typed?.[k], v)])) : joined

/** The version on the website becomes the one we started from. Without `choices` only if there is nothing to choose. */
function rebase(fields: Field[], e: Entry, now: { base: string; value: Value }, choices?: Record<string, Choice>) {
  // Somebody else published an event under the name that my new one got here: mine takes another.
  if (fields === docOf('events')!.fields) {
    const has = (v: Value, id: string) => v.events.find((x: EventValue) => x.id === id)
    for (const x of e.value.events as EventValue[]) {
      const other = !has(e.from, x.id) && has(now.value, x.id)
      if (other && !same(tidy(eventList.fields, x), tidy(eventList.fields, other))) x.id = state.renamed[x.id] = eventName(x.title, x.date, [...now.value.events, ...e.value.events])
    }
  }
  const joined = merge(fields, tidy(fields, e.from), tidy(fields, e.value), tidy(fields, now.value), choices)
  // The entry itself stays: a form that is open writes into it.
  if (choices || !joined.clashes.length) Object.assign(e, { base: now.base, from: clone(toRaw(now.value)), value: asTyped(e.value, joined.value) })
}
export const settle = (b: Bundle, choices: Record<string, Choice>) =>
  (b.kind === 'doc' ? rebase(docOf(b.key)!.fields, b.entry, state.content!.docs[b.key]!, choices) : rebase(postDoc.fields, b.entry, publishedPost(b.key)!, choices))
/** Who published the newer version, and when, if the Desk did it. */
export const newer = (b: Bundle) => state.history.find(p => p.what.some(w => w === b.title || w === `Undone: ${b.title}` || w === `Blog: ${b.title}`))
/** Someone took down a post I was editing: keep mine as a new post, under the same title. */
export function keepAsNew(b: Bundle) {
  state.kept.posts[`~${b.key}`] = { base: null, from: null, value: b.value }
  drop(b)
}

/** After the website's words were read again: join what can be joined without asking. */
function catchUp() {
  for (const [id, e] of Object.entries(state.kept.docs)) {
    const now = state.content!.docs[id]
    if (now && e.base !== now.base) rebase(docOf(id)!.fields, e, now)
  }
  for (const [key, e] of Object.entries(state.kept.posts)) {
    const now = publishedPost(key)
    // Published after all: only the answer got lost on the way.
    if (!e.from && state.content!.posts.some(p => same(tidy(postDoc.fields, p.value), tidy(postDoc.fields, e.value)))) { delete state.kept.posts[key]; state.turn++; continue }
    if (!e.from || now?.base === e.base) continue
    if (now && e.value) rebase(postDoc.fields, e, now)
    else if (now) e.base = now.base // taking it down stays what I want
    else if (!bundle('post', key, e) || !e.value) { delete state.kept.posts[key]; state.turn++ } // gone, and nothing of mine is lost
  }
}

/* --- Questions that nobody has answered yet ----------------------------------------------------------- */

export interface Asked { ask: ToConfirm; key: string; doc: Doc; /** Where it is now; null = no longer there. */ at: string[] | null; answered: boolean; words: string; /** This person changed the words. */ changed: boolean; /** Only the service time in them is new. */ retimed: boolean }

/** An event marked “Not confirmed yet” is confirmed by taking that mark off. */
export const pencilled = (q: ToConfirm) => q.at.length === 3 && q.at[0] === 'events' && !!(state.content!.docs.events!.value as { events?: EventValue[] }).events?.find(e => e.id === q.at[2])?.draft

export const questions = computed<Asked[]>(() => (state.content?.toConfirm.value ?? []).flatMap(q => {
  const doc = docOf(q.at[0]!)
  if (!doc) return []
  const from = state.content!.docs[doc.id]!.value, value = state.kept.docs[doc.id]?.value ?? from
  const at = locate(doc, from, value, q.at.slice(1)), was = locate(doc, from, from, q.at.slice(1)), key = q.at.join('.')
  const answered = !at || (pencilled(q) ? !get(value, at).draft : state.kept.confirmed.some(c => c.join('.') === key))
  // Whether a cancelled event is right is no question now. It comes back if the event is put back.
  if (at && !answered && get(value, at)?.cancelled) return []
  const words = at ? fill(wordsAt(doc, value, at), tokens.value) : ''
  const there = was && wordsAt(doc, from, was), changed = there !== null && words !== fill(there, tokens.value)
  return { ask: q, key, doc, at, answered, words, changed, retimed: !changed && there !== null && words !== fill(there, tokenValues(state.content!.docs.church!.value as Value)) }
}))

/** The value at a path, as one text. */
function wordsAt(doc: Doc, value: Value, at: string[]): string {
  let fields = doc.fields
  for (let n = 0; n < at.length; n++) {
    const f = fields.find(x => x.key === at[n])!
    value = value?.[f.key]
    if (n === at.length - 1) return show(f, value)
    if (f.type === 'group') fields = f.fields
    else if (f.type === 'list') {
      value = value?.[at[++n]!]
      if (n === at.length - 1) return value ? show(f, [value]) : ''
      fields = f.fields
    } else return String(value?.[at[n + 1]!] ?? '')
  }
  return ''
}

export function answer(q: Asked, right: boolean) {
  if (pencilled(q.ask) && q.at) {
    const e = openDoc('events')
    set(e.value, [...q.at, 'draft'], right ? undefined : true)
  } else state.kept.confirmed = [...state.kept.confirmed.filter(c => c.join('.') !== q.key), ...(right ? [q.ask.at] : [])]
}
/** Questions about words that were changed. Review asks them beside the change, the last one if there are several. */
export const beside = computed(() => {
  const out = new Map<Change, Asked[]>()
  for (const b of bundles.value) for (const q of b.kind === 'doc' ? questions.value : []) {
    if (q.doc.id !== b.key || !q.at) continue
    const about = b.changes.filter(c => c.kind !== 'removed' && c.kind !== 'order' && q.at!.slice(0, c.at.length).every((k, i) => c.at[i] === k)
      // Calling off one date says nothing about the event itself.
      && !(q.at![0] === 'events' && ['draft', 'cancelled', 'exceptions'].includes(c.at.at(-1)!)))
    const c = about.at(-1)
    if (c) out.set(c, [...(out.get(c) ?? []), q])
  }
  return out
})
/** Answers that are a change of their own. (Confirming an event already shows as a change to it.) */
export const answers = computed(() => {
  const there = new Set([...beside.value.values()].flat())
  return questions.value.filter(q => q.at && q.answered && !pencilled(q.ask) && !there.has(q))
})

export const waiting = computed(() => bundles.value.reduce((n, b) => n + b.changes.length, 0) + answers.value.length + (newEvent.value ? 1 : 0))

const partOfDay = (time: string) => (time < '12:00' ? 'morning' : time < '17:00' ? 'afternoon' : 'evening')
/**
 * A new service time does not reach words that name a time themselves (“8:45am”, “an hour and a half”).
 * Hours are only worth a look when it takes longer or shorter now, “Sunday morning” when it moves to another part of the day.
 */
export const ownTimes = computed(() => {
  const now = state.content?.docs.church?.value as Value, next = state.kept.docs.church?.value
  if (!next || same(now.service, next.service)) return []
  const out: { doc: Doc; at: string[]; words: string; /** Changed by this person already. */ mine: boolean }[] = []
  const moved = partOfDay(now.service.start) !== partOfDay(next.service.start)
  const longer = lasts(now.service.start, now.service.end) !== lasts(next.service.start, next.service.end)
  const names = (v: string) => /\d ?[ap]m\b/i.test(v) || (longer && /\bhours?\b/i.test(v)) || (moved && /\b(?:mornings?|afternoons?|evenings?|noon)\b/i.test(v))
  const look = (fields: Field[], value: Value, found: (at: string[], v: string) => void, at: string[] = []) => {
    for (const f of fields) {
      const v = value?.[f.key], here = [...at, f.key]
      if (f.type === 'group') look(f.fields, v, found, here)
      else if (f.type === 'list') v?.forEach((item: Value, i: number) => look(f.fields, item, found, [...here, String(i)]))
      else if (f.type === 'texts') v?.forEach((t: string, i: number) => found([...here, String(i)], t))
      else if (typeof v === 'string') found(here, v)
    }
  }
  for (const id of ['home', 'visit', 'about', 'watch', 'calendar']) {
    const doc = docOf(id)!, there = state.content!.docs[id]!.value, before = new Set<string>()
    look(doc.fields, there, (_, v) => before.add(v))
    look(doc.fields, state.kept.docs[id]?.value ?? there, (at, v) => { if (names(v)) out.push({ doc, at, words: fill(v, tokens.value), mine: !before.has(v) }) })
  }
  return out.some(t => !t.mine) ? out : []
})

/** The name of a field, for a message about it: “Worship · In a sentence or two”. */
export function nameAt(b: Bundle, at: string[]): string {
  let fields = (b.kind === 'doc' ? docOf(b.key)! : postDoc).fields, value = b.value
  const out: string[] = []
  for (let n = 0; n < at.length; n++) {
    const f = fields.find(x => x.key === at[n])
    if (!f) break
    value = value?.[f.key]
    if (f.type === 'group') { fields = f.fields; if (n === at.length - 1) out.push(f.label); continue }
    if (f.type !== 'list' || n === at.length - 1) { out.push(f.label); break }
    value = value?.[at[++n]!]
    out.push(value?.[f.title] || `New ${f.item}`)
    fields = f.fields
  }
  return out.join(' · ')
}

/** The field at a path of keys, not inside a list. */
export function fieldAt(b: Bundle, at: string[]): Field | undefined {
  let fields = docOf(b.key)!.fields, f: Field | undefined
  for (const k of at) { f = fields.find(x => x.key === k); fields = f?.type === 'group' ? f.fields : [] }
  return f
}

/** The screen where a field is edited. `at` is a path in the document as it is now. */
export function linkTo(b: Pick<Bundle, 'kind' | 'key'>, at: string[] = []): string {
  const q = (p: string[]) => (p.length ? `?at=${encodeURIComponent(p.join('.'))}` : '')
  if (b.kind === 'post') return `/blog/${b.key}${q(at)}`
  if (b.key !== 'events') return `/page/${b.key}${q(at)}`
  if (at[0] === 'sunday') return `/calendar/sunday-worship${q(at)}`
  const e = at[1] === undefined ? undefined : eventsNow.value.events[Number(at[1])]
  return e ? `/calendar/${e.id}${q(at.length > 2 ? at : [])}` : '/calendar'
}

/* --- Pictures ------------------------------------------------------------------------------------------- */

const usedPictures = () => new Set(Object.values(state.kept.posts).map(e => (e.value as Post | null)?.image?.src.split('/').pop()))
export async function addPicture(name: string, blob: Blob) {
  await keepPicture(state.user!.email, name, blob)
  state.pictures[name] = URL.createObjectURL(blob)
}
/** From this device if it is not published yet; otherwise the Desk's server has it, even before the website does. */
export const pictureUrl = (src: string) => state.pictures[src.split('/').pop()!] ?? src

async function loadPictures() {
  const who = state.user!.email, used = usedPictures()
  for (const name of await pictureNames(who)) {
    if (!used.has(name)) { await dropPicture(who, name); continue }
    const blob = await getPicture(who, name)
    if (blob && !state.pictures[name]) state.pictures[name] = URL.createObjectURL(blob)
  }
}

/* --- Publishing ------------------------------------------------------------------------------------------ */

export async function publish(): Promise<void> {
  const going = bundles.value.filter(b => !b.entry.later)
  const later = new Set(bundles.value.filter(b => b.entry.later && b.kind === 'doc').map(b => b.key))
  const changes: Sent[] = going.map(b => (b.kind === 'doc'
    ? { kind: 'doc', id: b.key, base: b.entry.base!, value: b.value }
    : { kind: 'post', slug: postAddress(b.key), base: b.entry.base, value: b.value }))
  const images: { name: string; data: string }[] = []
  for (const b of going) {
    const src = b.kind === 'post' && b.value?.image?.src, name = src && src.split('/').pop()
    if (!name || b.entry.from?.image?.src === src) continue
    const blob = await getPicture(state.user!.email, name)
    if (!blob) throw new Refused(`The photograph of “${b.title}” is no longer on this device. Please add it again.`, 422)
    images.push({ name, data: await toBase64(blob) })
  }
  const confirmed = questions.value.filter(q => q.at && q.answered && !later.has(q.doc.id)).map(q => q.ask.at)
  try {
    const { commit } = await call<{ commit: string }>('/api/publish', { changes, images, confirmed })
    going.forEach(drop)
    state.kept.confirmed = state.kept.confirmed.filter(c => !confirmed.some(d => d.join('.') === c.join('.')))
    save()
    onItsWay(commit)
  } catch (e) {
    if (e instanceof Refused && e.status === 409) await readAgain()
    throw e
  }
  await readAgain()
}

export async function undo(id: string): Promise<void> {
  const { commit } = await call<{ commit: string }>('/api/undo', { id })
  onItsWay(commit)
  await readAgain()
}

const liveKey = 'desk-live'
let timer: ReturnType<typeof setTimeout> | undefined
export const SLOW = 10 * 60_000

function onItsWay(commit: string) {
  state.live = { commit, since: Date.now(), state: state.local ? 'live' : 'going' }
  if (!state.local) localStorage.setItem(liveKey, JSON.stringify(state.live))
  follow()
}
export function closeLive() {
  state.live = null
  localStorage.removeItem(liveKey)
}
/** Ask now and then whether the website shows it yet. */
function follow() {
  clearTimeout(timer)
  if (state.live?.state !== 'going') return
  timer = setTimeout(async () => {
    const commit = state.live?.commit
    try {
      const { live } = await call<{ live: boolean }>(`/api/live?commit=${encodeURIComponent(commit!)}`)
      if (live && state.live?.commit === commit) { state.live!.state = 'live'; localStorage.removeItem(liveKey) }
    } catch { /* asked again below */ }
    if (!state.expired) follow()
  }, Date.now() - state.live.since > SLOW ? 30_000 : 6_000)
}

/* --- Saved in this browser --------------------------------------------------------------------------------- */

export const keptKey = (email: string) => `desk:${email}`
/** Only what differs is worth saving. */
export const pack = (kept: Kept): string => JSON.stringify({
  ...kept,
  // An item that was added and never written in is not kept: after a reload nobody would know what it is.
  docs: Object.fromEntries(Object.entries(kept.docs).map(([id, e]) => [id, { ...e, value: filled(docOf(id)?.fields ?? [], e.value, e.from) }] as const).filter(([, e]) => !same(e.from, e.value))),
  posts: Object.fromEntries(Object.entries(kept.posts).filter(([, e]) => (e.from ? !same(e.from, e.value) : !emptyPost(e.value)))),
  event: written(kept.event) ? kept.event : undefined,
})
export function unpack(text: string | null): Kept {
  try { return { ...noKept(), ...JSON.parse(text ?? '{}') } } catch { return noKept() }
}

let saveTimer: ReturnType<typeof setTimeout> | undefined
export function save() {
  clearTimeout(saveTimer)
  saveTimer = undefined
  if (!state.user) return
  try { localStorage.setItem(keptKey(state.user.email), pack(toRaw(state.kept))); state.unsaved = false } catch { state.unsaved = true }
}

/* --- Starting and leaving ------------------------------------------------------------------------------------ */

let reads = 0, readAt = 0
async function readAgain() {
  const n = ++reads
  const [content, history] = await Promise.all([call<Content>('/api/content'), call<Past[]>('/api/history').catch(() => state.history)])
  if (n !== reads) return // a later reading is on its way, or here already
  readAt = Date.now()
  state.today = todayIn()
  state.content = content
  state.history = history
  catchUp()
}

export const STALE = 5 * 60_000
/** Back at a Desk that was left open: what does the website say now? What is being written stays as it is. */
function lookAgain() {
  const was = readAt
  if (state.phase !== 'ready' || state.expired || document.hidden || Date.now() - was < STALE) return
  readAt = Date.now()
  readAgain().catch(() => { readAt = was }) // asked again the next time
}

export async function start() {
  whenExpired(() => { if (state.user) { save(); state.expired = true } })
  try {
    Object.assign(state, await call<Session>('/api/session'))
    if (!state.user) { state.phase = 'signed-out'; return }
    state.kept = unpack(localStorage.getItem(keptKey(state.user.email)))
    try { state.live = JSON.parse(localStorage.getItem(liveKey) ?? 'null') } catch { /* begins empty */ }
    if (state.live?.state !== 'going') closeLive()
    await readAgain()
    // Before the first screen: the server does not know the photographs that are only on this device.
    await loadPictures().catch(() => { state.unsaved = true })
    state.phase = 'ready'
  } catch (e) { state.phase = 'failed'; state.why = (e as Error).message; return }
  watch(() => state.kept, () => { saveTimer ??= setTimeout(save, 250) }, { deep: true })
  addEventListener('pagehide', () => { if (saveTimer) save() })
  document.addEventListener('visibilitychange', () => { if (document.hidden && saveTimer) save(); lookAgain() })
  addEventListener('focus', lookAgain)
  // “It is live” has been read once the next change begins.
  watch(waiting, (n, before) => { if (n > before && state.live?.state === 'live') closeLive() })
  // The same person in a second tab: this one takes over what was written there.
  addEventListener('storage', e => { if (state.user && e.key === keptKey(state.user.email) && !document.hasFocus()) { state.kept = unpack(e.newValue); catchUp(); state.turn++; loadPictures().catch(() => {}) } })
  follow()
}

export async function signOut() {
  let forget: string | undefined = 'forget'
  if (waiting.value) {
    forget = await ask({
      title: 'Sign out?',
      text: waiting.value === 1
        ? 'You have a change that you have not published. It can stay on this device until you come back. If other people use this device, remove it.'
        : `You have ${waiting.value} changes that you have not published. They can stay on this device until you come back. If other people use this device, remove them.`,
      options: [{ label: `Sign out and keep ${waiting.value === 1 ? 'it' : 'them'}`, value: 'keep', strong: true }, { label: `Sign out and remove ${waiting.value === 1 ? 'it' : 'them'}`, value: 'forget' }],
    })
    if (!forget) return
  }
  save()
  await call('/api/logout', {})
  const who = state.user!.email
  if (forget === 'forget') {
    state.kept = noKept()
    localStorage.removeItem(keptKey(who))
    localStorage.removeItem(liveKey)
    for (const name of await pictureNames(who).catch(() => [])) await dropPicture(who, name)
  }
  state.phase = 'starting'
  state.user = null
  location.assign('/')
}
export const signInAgain = () => location.assign(signInLink(location.pathname + location.search))
