import { beforeEach, describe, expect, it, vi } from 'vitest'
import toConfirm from '../fixtures/data/to-confirm.json'
import visit from '../fixtures/data/visit.json'
import { docs } from '../../../src/content/schema'
import { clone, type Value } from '../../src/lib/change'

const FILES = import.meta.glob<Value>('../fixtures/data/*.json', { eager: true, import: 'default' })

/** A small stand-in for the Desk's server. */
let site: { docs: Record<string, { base: string; value: Value }>; posts: { slug: string; base: string; value: Value }[] }
let user = { name: 'Test Editor', email: 'editor@example.com' }
let calls: { path: string; body?: Value }[], answers: Record<string, () => Response>
const json = (v: unknown, status = 200) => Response.json(v, { status })

const POST = { title: 'Hope', date: '2026-12-01', author: 'Test Editor', summary: 'A few words.', body: 'Text.' }
beforeEach(() => {
  vi.resetModules()
  vi.unstubAllGlobals()
  localStorage.clear()
  user = { name: 'Test Editor', email: 'editor@example.com' }
  calls = []
  site = { docs: Object.fromEntries(docs.map(d => [d.id, { base: 'a', value: clone(FILES[`../fixtures/data/${d.id}.json`]) }])), posts: [{ slug: 'hope', base: 'a', value: clone(POST) }] }
  answers = {}
  vi.stubGlobal('fetch', async (path: string, init?: RequestInit) => {
    calls.push({ path, body: init?.body ? JSON.parse(String(init.body)) : undefined })
    if (answers[path]) return answers[path]!()
    if (path === '/api/session') return json({ user, siteUrl: 'https://example.com', local: true })
    if (path === '/api/content') return json({ head: 'h', ...clone(site), toConfirm: { base: 'a', value: toConfirm } })
    if (path === '/api/history') return json([])
    if (path === '/api/publish') return json({ commit: 'c'.repeat(40) })
    return json({})
  })
})
/** The store as after opening (or reloading) the page. */
async function open() {
  vi.resetModules()
  const s = await import('../../src/store')
  await s.start()
  expect(s.state.phase, s.state.why).toBe('ready')
  return s
}

describe('work that is not published yet', () => {
  it('counts only what differs, and is there again after a reload', async () => {
    const a = await open()
    const e = a.openDoc('visit')
    expect(a.waiting.value).toBe(0)
    e.value.parking = 'Behind the church.'
    e.value.kids = `${visit.kids} ` // a stray space is not a change
    expect(a.waiting.value).toBe(1)
    a.save()
    const b = await open()
    expect(b.waiting.value).toBe(1)
    expect(b.openDoc('visit').value.parking).toBe('Behind the church.')
  })
  it('names the words that keep their own time when the service time changes', async () => {
    const a = await open()
    a.openDoc('visit').value.parking = 'The gate opens at 8:15 am.'
    a.openDoc('visit').value.kids = 'Children meet at {time}.' // follows by itself
    expect(a.ownTimes.value).toEqual([])
    a.openDoc('church').value.service.start = '10:00'
    const found = a.ownTimes.value.map(t => t.at.join('.'))
    expect(found).toContain('parking')
    expect(found).not.toContain('kids')
  })
  it('looks for hours and parts of the day only when those changed, and says what was changed already', async () => {
    const a = await open(), service = a.openDoc('church').value.service, words = () => a.ownTimes.value.map(t => [t.at.join('.'), t.mine])
    a.openDoc('visit').value.parking = 'Come early on Sunday morning.'
    a.openDoc('visit').value.kids = 'It is an hour of play.'
    Object.assign(service, { start: '10:00', end: '11:30' })
    expect(words().filter(([at]) => at === 'parking' || at === 'kids')).toEqual([])
    service.end = '12:30'
    a.openDoc('visit').value.wear = 'Any time, 8am or later.'
    expect(words()).toEqual(expect.arrayContaining([['kids', true], ['wear', true]]))
    Object.assign(service, { start: '18:00', end: '19:30' })
    expect(words()).toContainEqual(['parking', true])
  })
  it('an end that only moved along goes back with its start', async () => {
    const a = await open(), service = () => a.openDoc('church').value.service, undoStart = () => { const b = a.bundles.value[0]!; a.dropChange(b, b.changes.find(c => c.at.at(-1) === 'start')!) }
    const { start, end } = clone(service())
    Object.assign(service(), { start: '11:00', end: '12:30' })
    undoStart()
    expect(service()).toEqual({ start, end })
    Object.assign(service(), { start: '11:00', end: '13:00' })
    undoStart()
    expect(service()).toEqual({ start, end: '13:00' })
    // Emptied, because it would have been past midnight.
    Object.assign(service(), { start: '23:00', end: '' })
    a.openDoc('church').from.service.end = end
    undoStart()
    expect(service()).toEqual({ start, end })
  })
  it('an item that was added and never written in is not a change, and not kept', async () => {
    const a = await open(), list = a.openDoc('messages').value.messages, n = list.length
    list.unshift({ title: '', date: '2026-12-20', speaker: '', url: '' })
    expect(a.waiting.value).toBe(0)
    a.save()
    expect((await open()).openDoc('messages').value.messages).toHaveLength(n)
    list[0].title = 'A message'
    expect(a.waiting.value).toBe(1)
  })
  it('an item of the website that was emptied to be written anew is still there after a reload', async () => {
    const a = await open(), truths = a.openDoc('about').value.beliefs.truths, n = truths.length
    truths[1] = ''
    a.save()
    const b = await open()
    expect(b.openDoc('about').value.beliefs.truths).toHaveLength(n)
    expect(b.bundles.value[0]!.problems).toHaveLength(1)
  })
  it('keeps a post back until its day', async () => {
    const a = await open(), key = a.newPost()
    a.openPost(key)!.value = { ...POST, title: 'Later', date: '2099-01-01' }
    expect(a.bundles.value[0]!.problems).toMatchObject([{ at: ['date'] }])
  })
  it('belongs to the person who is signed in', async () => {
    const a = await open()
    a.openDoc('visit').value.parking = 'Mine.'
    a.save()
    user = { name: 'Second Editor', email: 'second@example.com' }
    const b = await open()
    expect(b.waiting.value).toBe(0)
    b.openDoc('visit').value.kids = 'Hers.'
    b.save()
    user = { name: 'Test Editor', email: 'editor@example.com' }
    expect((await open()).bundles.value[0]!.changes.map(c => c.label)).toEqual(['Parking'])
  })
  it('survives a broken save, and says when the browser does not keep it', async () => {
    localStorage.setItem('desk:editor@example.com', '{broken')
    const a = await open()
    expect(a.waiting.value).toBe(0)
    vi.stubGlobal('localStorage', { setItem: () => { throw new Error('full') } })
    a.save()
    expect(a.state.unsaved).toBe(true)
  })
  it('goes back one change at a time', async () => {
    const a = await open(), e = a.openDoc('visit')
    e.value.parking = 'A.'; e.value.kids = 'B.'
    a.dropChange(a.bundles.value[0]!, a.bundles.value[0]!.changes[0]!)
    expect(a.bundles.value[0]!.changes).toHaveLength(1)
    a.dropChange(a.bundles.value[0]!, a.bundles.value[0]!.changes[0]!)
    expect(a.waiting.value).toBe(0)
  })
  it('is kept when the sign-in runs out', async () => {
    const a = await open()
    a.openDoc('visit').value.parking = 'Kept.'
    answers['/api/publish'] = () => json({ error: 'Please sign in again.' }, 401)
    await expect(a.publish()).rejects.toMatchObject({ status: 401 })
    expect(a.state.expired).toBe(true)
    expect((await open()).openDoc('visit').value.parking).toBe('Kept.')
  })
})

describe('posts and events', () => {
  it('a new post gets its address from the title, and never one that is taken', async () => {
    const a = await open(), one = a.newPost(), two = a.newPost()
    a.openPost(one)!.value.title = 'Hope & Light'
    a.openPost(two)!.value.title = 'Hope'
    expect([a.postAddress(one), a.postAddress(two), a.postAddress('hope')]).toEqual(['hope-light', `hope-${new Date().getFullYear()}`, 'hope'])
  })
  it('“index” is the list of posts, never a post', async () => {
    const a = await open(), key = a.newPost()
    Object.assign(a.openPost(key)!.value, { title: 'Index', date: '2026-12-21' })
    expect(a.postAddress(key)).toBe('index-2026')
  })
  it('a post that was published although no answer came is not published twice', async () => {
    const a = await open(), key = a.newPost()
    a.openPost(key)!.value = { ...POST, title: 'Once ' }
    answers['/api/publish'] = () => { site.posts.push({ slug: 'once', base: 'b', value: { ...POST, title: 'Once' } }); return json({ error: 'x' }, 503) }
    await expect(a.publish()).rejects.toMatchObject({ status: 503 })
    a.save()
    const b = await open()
    expect([b.waiting.value, Object.keys(b.state.kept.posts)]).toEqual([0, []])
  })
  it('two people add an event with the same name: mine gets another permanent name', async () => {
    const a = await open(), event = { title: 'Garden Morning', date: '2027-01-16', start: '10:00', location: '{address}', category: 'community' as const }
    a.state.kept.event = { id: '', ...event }
    a.addEvent()
    answers['/api/publish'] = () => json({ error: 'x' }, 409)
    site.docs.events!.base = 'b'
    site.docs.events!.value.events.push({ id: 'garden-morning', ...event, start: '09:00' })
    await expect(a.publish()).rejects.toMatchObject({ status: 409 })
    const b = a.bundles.value[0]!
    expect(b.value.events.filter((e: Value) => e.title === event.title).map((e: Value) => `${e.id} ${e.start}`).sort()).toEqual(['garden-morning 09:00', 'garden-morning-2027 10:00'])
    expect([b.changes.map(c => c.label), b.problems, b.clashes]).toEqual([['New event: Garden Morning'], [], undefined])
    expect(a.state.renamed).toEqual({ 'garden-morning': 'garden-morning-2027' })
  })
  it('an empty new post is not a change', async () => {
    const a = await open()
    a.newPost()
    expect(a.waiting.value).toBe(0)
  })
  it('an event name is new, valid and not a reserved one', async () => {
    const { eventName } = await open()
    const has = (id: string) => [{ id, title: '', date: '' }]
    expect(eventName('Harvest Supper', '2027-01-29', [])).toBe('harvest-supper')
    expect(eventName('Harvest Supper', '2027-01-29', has('harvest-supper'))).toBe('harvest-supper-2027')
    expect(eventName('All', '2027-01-29', [])).toBe('all-2027')
    expect(eventName('!!!', '', [])).toBe('untitled')
  })
})

describe('a new event that is being written', () => {
  const half = { id: '', title: 'Choir Practice', date: '', location: '{address}', category: 'community' as const }
  it('is waiting work from the first word on, also after a reload', async () => {
    const a = await open()
    a.startEvent()
    expect([a.waiting.value, a.newEvent.value]).toEqual([0, undefined])
    a.state.kept.event!.title = 'Choir Practice'
    expect(a.waiting.value).toBe(1)
    expect(a.newEventProblems.value).toMatchObject([{ at: ['new', 'date'] }])
    expect(a.addEvent()).toBeUndefined()
    a.save()
    expect((await open()).newEvent.value).toMatchObject({ title: 'Choir Practice' })
  })
  it('goes on the calendar once it is complete, and is not lost when something else is published', async () => {
    const a = await open()
    a.state.kept.event = { ...half }
    a.openDoc('visit').value.parking = 'Now.'
    await a.publish()
    expect(a.waiting.value).toBe(1)
    a.state.kept.event!.date = '2027-01-05'
    expect(a.addEvent()).toMatchObject({ id: 'choir-practice' })
    expect(a.bundles.value[0]!.changes.map(c => c.label)).toEqual(['New event: Choir Practice'])
    expect(a.waiting.value).toBe(1)
  })
  it('is asked about when signing out, and before it is thrown away', async () => {
    const a = await open()
    a.state.kept.event = { ...half }
    void a.signOut()
    await vi.waitFor(() => expect(a.state.ask?.title).toBe('Sign out?'))
    a.state.ask!.answer()
    const gone = a.throwAwayEvent()
    a.state.ask!.answer()
    expect([await gone, a.waiting.value]).toEqual([false, 1])
    const sure = a.throwAwayEvent()
    a.state.ask!.answer('yes')
    expect([await sure, a.waiting.value]).toEqual([true, 0])
  })
})

describe('questions', () => {
  it('know a new service time from words somebody changed', async () => {
    const a = await open(), q = () => a.questions.value.find(x => x.key === 'visit.firstSunday.steps.0')!
    Object.assign(a.openDoc('church').value.service, { start: '11:00', end: '12:30' })
    expect([q().changed, q().retimed, q().words.includes('10:45am')]).toEqual([false, true, true])
    a.openDoc('visit').value.firstSunday.steps[0].text = 'Come in.'
    expect([q().changed, q().retimed]).toEqual([true, false])
  })
  it('are asked beside the words that were changed, and count once', async () => {
    const a = await open(), q = () => a.questions.value.find(x => x.key === 'visit.parking')!
    expect(q().changed).toBe(false)
    a.openDoc('visit').value.parking = 'Behind the church.'
    expect([q().changed, q().answered]).toEqual([true, false])
    const c = a.bundles.value[0]!.changes[0]!
    expect(a.beside.value.get(c)!.map(x => x.key)).toEqual(['visit.parking'])
    a.answer(q(), true)
    expect([a.waiting.value, a.answers.value]).toEqual([1, []])
    a.dropChange(a.bundles.value[0]!, a.bundles.value[0]!.changes[0]!) // the answer was about those words
    expect([a.waiting.value, q().answered]).toEqual([0, false])
  })
  it('about an event: asked beside its new time, not beside one cancelled date, and not at all when it is cancelled', async () => {
    const a = await open(), key = 'events.events.midweek-bible-study', study = () => a.openDoc('events').value.events[0]
    study().exceptions = ['2099-01-07']
    expect(a.beside.value.size).toBe(0)
    study().start = '18:30'
    expect([...a.beside.value.values()].flat().map(q => q.key)).toEqual([key])
    study().cancelled = true
    expect(a.questions.value.some(q => q.key === key)).toBe(false)
    delete study().cancelled
    expect(a.questions.value.some(q => q.key === key)).toBe(true)
  })
  it('“Yes, this is right” is sent along; for an event it takes the mark off', async () => {
    const a = await open()
    const parking = a.questions.value.find(q => q.key === 'visit.parking')!, night = a.questions.value.find(q => q.key === 'events.events.prayer-night')!
    expect(night.words).toContain('the first Friday of every month')
    a.answer(parking, true); a.answer(night, true)
    expect(a.waiting.value).toBe(2)
    await a.publish()
    const sent = calls.find(c => c.path === '/api/publish')!.body
    expect(sent.confirmed).toEqual(expect.arrayContaining([['visit', 'parking'], ['events', 'events', 'prayer-night']]))
    expect(sent.changes).toHaveLength(1)
    expect(sent.changes[0].value.events[1]).not.toHaveProperty('draft')
    expect(a.waiting.value).toBe(0)
  })
  it('can be taken back', async () => {
    const a = await open(), q = () => a.questions.value.find(x => x.key === 'events.events.prayer-night')!
    a.answer(q(), true); a.answer(q(), false)
    expect(a.waiting.value).toBe(0)
  })
})

describe('a Desk that was left open', () => {
  const back = async (minutes: number) => { vi.spyOn(Date, 'now').mockReturnValue(Date.now() + minutes * 60_000); dispatchEvent(new Event('focus')); await new Promise(r => setTimeout(r, 20)); vi.restoreAllMocks() }
  it('reads the website again, and an open form goes on with the same entry', async () => {
    const a = await open(), e = a.openDoc('visit'), other = a.openDoc('about')
    e.value.parking = 'Being typed '
    site.docs.visit = { base: 'b', value: { ...clone(visit), kids: 'Theirs.' } }
    site.docs.about = { base: 'b', value: { ...clone(site.docs.about!.value), page: { ...site.docs.about!.value.page, title: 'Theirs' } } }
    await back(2)
    expect(e.value.kids).toBe(visit.kids)
    await back(6)
    expect(a.openDoc('visit')).toBe(e)
    expect([e.value.parking, e.value.kids]).toEqual(['Being typed ', 'Theirs.'])
    expect(a.openDoc('about')).toBe(other)
    expect([other.value.page.title, a.waiting.value]).toEqual(['Theirs', 1])
  })
})

describe('publishing', () => {
  it('its message goes when the next change begins, and does not come back after a reload', async () => {
    const a = await open()
    a.openDoc('visit').value.parking = 'Now.'
    await a.publish()
    expect(a.state.live?.state).toBe('live')
    expect((await open()).state.live).toBeNull()
    a.openDoc('visit').value.kids = 'Next.'
    await vi.waitFor(() => expect(a.state.live).toBeNull())
  })
  it('leaves out what is for later, and keeps it', async () => {
    const a = await open()
    a.openDoc('visit').value.parking = 'Now.'
    const key = a.newPost()
    a.openPost(key)!.value.title = 'Half a post'
    a.openPost(key)!.later = true
    await a.publish()
    expect(calls.find(c => c.path === '/api/publish')!.body.changes.map((c: Value) => c.id)).toEqual(['visit'])
    expect(a.bundles.value.map(b => b.title)).toEqual(['Half a post'])
  })
  it('joins someone else’s changes by itself when they do not touch mine', async () => {
    const a = await open()
    a.openDoc('visit').value.parking = 'Mine.'
    a.save()
    site.docs.visit = { base: 'b', value: { ...clone(visit), kids: 'Theirs.' } }
    const b = await open(), e = b.openDoc('visit')
    expect([e.base, e.value.parking, e.value.kids]).toEqual(['b', 'Mine.', 'Theirs.'])
    expect(b.bundles.value[0]!.changes).toHaveLength(1)
  })
  it('asks when both changed the same words, and keeps mine until then', async () => {
    const a = await open()
    a.openDoc('visit').value.parking = 'Mine.'
    site.docs.visit = { base: 'b', value: { ...clone(visit), parking: 'Theirs.' } }
    answers['/api/publish'] = () => json({ error: 'Someone else was first.', conflicts: [] }, 409)
    await expect(a.publish()).rejects.toMatchObject({ status: 409 })
    const b = a.bundles.value[0]!
    expect(b.clashes).toMatchObject([{ id: 'parking', mine: 'Mine.', theirs: 'Theirs.' }])
    expect(b.entry.value.parking).toBe('Mine.')
    a.settle(b, { parking: 'mine' })
    expect(a.bundles.value[0]).toMatchObject({ entry: { base: 'b' }, changes: [{ before: 'Theirs.', after: 'Mine.' }] })
    expect(a.bundles.value[0]!.clashes).toBeUndefined()
  })
  it('knows when the post I was changing was taken down', async () => {
    const a = await open()
    a.openPost('hope')!.value.title = 'More hope'
    a.save()
    site.posts = []
    const b = await open()
    expect(b.bundles.value[0]!.gone).toBe(true)
    b.keepAsNew(b.bundles.value[0]!)
    expect(b.bundles.value[0]).toMatchObject({ entry: { base: null }, title: 'More hope' })
  })
})
