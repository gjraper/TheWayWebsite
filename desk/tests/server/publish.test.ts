// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { write } from '../../server/files'
import { github } from '../../server/github'
import { authorName, makeMessage, plain, readMessage } from '../../server/message'
import { LIMITS } from '../../server/types'
import { EDITOR, SITE, aPost, base64, image, setUp, webp, website } from './fakes'

const HOME = 'src/content/data/home.json', EVENTS = 'src/content/data/events.json', ASK = 'src/content/data/to-confirm.json'
let d: Awaited<ReturnType<typeof setUp>>, errors: ReturnType<typeof vi.spyOn>
beforeEach(async () => { errors = vi.spyOn(console, 'error').mockImplementation(() => {}); d = await setUp(); await d.signIn() })
const body = async (r: Response) => r.json() as Promise<any>
const history = async () => body(await d.get('/api/history'))
const undo = (id: string) => d.send('/api/undo', { id })

describe('reading', () => {
  it('gives every page, the posts newest first and the open questions, each with its version', async () => {
    d.repo.push({ 'src/content/blog/old.json': write(aPost({ date: '2026-01-01' })), 'src/content/blog/new.json': write(aPost()) })
    const c = await body(await d.get('/api/content'))
    expect(c.head).toBe(d.repo.head)
    expect(c.docs.home).toEqual({ base: d.repo.id(HOME), value: d.repo.json(HOME) })
    expect(c.posts.map((p: any) => p.slug)).toEqual(['new', 'old'])
    expect(c.toConfirm).toEqual({ base: d.repo.id(ASK), value: [] })
  })
})

describe('publishing', () => {
  it('makes one commit, with the name but no address of the editor (rule 6)', async () => {
    const parent = d.repo.head
    const r = await d.send('/api/publish', {
      changes: [
        { kind: 'doc', id: 'home', base: d.repo.id(HOME), value: { ...d.repo.json(HOME), welcome: 'Come in' } },
        { kind: 'post', slug: 'hope-and-light', base: null, value: aPost({ image: image('candles.webp') }) },
      ],
      images: [{ name: 'candles.webp', data: base64(webp()) }], confirmed: [],
    })
    expect(await body(r)).toEqual({ commit: d.repo.head })
    const c = d.repo.commits.get(d.repo.head)!
    expect(c.parents).toEqual([parent])
    expect(c.author).toMatchObject({ name: EDITOR.name, email: 'the-desk@the-way.invalid' })
    expect(JSON.stringify(c)).not.toContain(EDITOR.email)
    expect(c.message.split('\n')[0]).toBe('Desk: Home, Blog: Hope & Light')
    expect(d.repo.json(HOME).welcome).toBe('Come in')
    expect(d.repo.files().get('public/images/blog/candles.webp')).toEqual(Buffer.from(webp()))
    expect(d.repo.text('README.md')).toBe('Not for the Desk.')
    expect(d.repo.calls.filter(x => x.method === 'PATCH')).toMatchObject([{ body: { force: false } }])
    expect((await d.get('/images/blog/candles.webp')).headers.get('content-type')).toBe('image/webp')
  })

  it('writes two spaces, the order of the rulebook and a new line at the end', async () => {
    const value = d.repo.json(HOME)
    value.welcome = 'New'
    await d.send('/api/publish', { changes: [{ kind: 'doc', id: 'home', base: d.repo.id(HOME), value: Object.fromEntries(Object.entries(value).reverse()) }] })
    expect(d.repo.text(HOME)).toBe(`${JSON.stringify(value, null, 2)}\n`)
  })

  it('does nothing when nothing is different, also when the same is sent twice', async () => {
    const base = d.repo.id(HOME), value = { ...d.repo.json(HOME), welcome: 'Once' }, send = () => d.send('/api/publish', { changes: [{ kind: 'doc', id: 'home', base, value }] })
    const first = await body(await send())
    expect(await body(await send())).toEqual(first)
    expect((await history()).length).toBe(1)
  })

  it('takes a post down, and its photograph with it unless another post uses it', async () => {
    const pic = [{ name: 'a.webp', data: base64(webp()) }]
    await d.publishPost('one', aPost({ image: image('a.webp') }), pic)
    await d.publishPost('two', aPost({ image: image('a.webp') }))
    expect((await d.publishPost('one', null)).status).toBe(200)
    expect(d.repo.text('src/content/blog/one.json')).toBeUndefined()
    expect(d.repo.id('public/images/blog/a.webp')).not.toBeNull()
    await d.publishPost('two', null)
    expect(d.repo.id('public/images/blog/a.webp')).toBeNull()
  })

  it('refuses what someone else changed first, and names it', async () => {
    const base = d.repo.id(HOME)
    d.repo.push({ [HOME]: write({ ...d.repo.json(HOME), welcome: 'Theirs' }) })
    const r = await d.send('/api/publish', { changes: [{ kind: 'doc', id: 'home', base, value: { ...d.repo.json(HOME), welcome: 'Mine' } }] })
    expect(r.status).toBe(409)
    expect((await body(r)).conflicts).toEqual([{ kind: 'doc', id: 'home', title: 'Home' }])
    expect(d.repo.json(HOME).welcome).toBe('Theirs')
    await d.publishPost('same', aPost({ title: 'First' }))
    expect((await body(await d.publishPost('same', aPost({ title: 'Second' }), [], null))).conflicts).toEqual([{ kind: 'post', slug: 'same', title: 'First' }])
  })

  it('tries again when something else moved at the last moment, and refuses when it was the same page', async () => {
    d.repo.before = () => d.repo.push({ 'README.md': 'Changed' })
    expect((await d.publishDoc('home', v => { v.welcome = 'Mine' })).status).toBe(200)
    expect([d.repo.json(HOME).welcome, d.repo.text('README.md')]).toEqual(['Mine', 'Changed'])
    d.repo.before = () => d.repo.push({ [HOME]: write({ ...d.repo.json(HOME), welcome: 'Theirs' }) })
    expect((await d.publishDoc('home', v => { v.welcome = 'Mine again' })).status).toBe(409)
    expect(d.repo.json(HOME).welcome).toBe('Theirs')
  })

  it('says only that something went wrong when GitHub refuses, and logs no secrets', async () => {
    d.repo.protected = true
    const r = await d.publishDoc('home', v => { v.welcome = 'Mine' })
    expect(r.status).toBe(500)
    expect(JSON.stringify(await body(r))).not.toMatch(/GitHub|422|token/i)
    const logged = errors.mock.calls.flat().join(' ')
    expect(logged).toContain('GitHub does not let the Desk write')
    expect(logged).not.toMatch(/github_pat|editor@|Test Editor|Mine/)
  })
})

describe('what the server does not accept (rules 1, 2, 6, 7)', () => {
  const nothingWritten = () => expect(d.repo.calls.some(c => c.method !== 'GET' && c.path !== '/graphql')).toBe(false)

  it.each(['../../../package', '..%2fx', 'a/b', 'a\\b', '.github', 'a.json', 'A', 'a\0', 'a\n', '', 'x'.repeat(81), 'index', '__proto__', null, 7, ['a']])('a post called %j', async slug => {
    expect((await d.publishPost(slug as string, aPost(), [], null)).status).toBe(400)
    nothingWritten()
  })
  it.each(['../x.webp', 'a/../../x.webp', 'a.svg', 'a.html', 'a.webp.html', 'a.webp\n', 'A.webp', '.webp', 'a.webp\0.svg', `${'x'.repeat(81)}.webp`])('a photograph called %j', async name => {
    expect((await d.publishPost('new', aPost(), [{ name, data: base64(webp()) }], null)).status).toBe(400)
    nothingWritten()
  })
  it.each(['to-confirm', 'constructor', '__proto__', '../home', 'package', 'post'])('a page called %j', async id => {
    expect((await d.send('/api/publish', { changes: [{ kind: 'doc', id, base: 'a'.repeat(40), value: {} }] })).status).toBe(400)
    nothingWritten()
  })

  it('fields the rulebook does not have, __proto__ among them', async () => {
    const text = JSON.stringify(d.repo.json(HOME)), send = (extra: string) => d.send('/api/publish', `{"changes":[{"kind":"doc","id":"home","base":"${d.repo.id(HOME)}","value":${text.replace('{', `{${extra},`)}}]}`)
    for (const extra of ['"script":"x"', '"__proto__":{"admin":true}', '"constructor":{}']) {
      const r = await send(extra)
      expect(r.status).toBe(422)
      expect((await body(r)).problems[0]).toMatchObject({ kind: 'doc', id: 'home' })
    }
    expect(({} as any).admin).toBeUndefined()
    nothingWritten()
  })

  it('values the form would not have let through, with the place', async () => {
    const r = await d.publishDoc('events', v => { v.events[1].date = '2026-02-30'; v.events[2].id = '../x' })
    expect(r.status).toBe(422)
    expect((await body(r)).problems).toEqual([{ kind: 'doc', id: 'events', at: ['events', '1', 'date'], message: expect.any(String) }])
    expect((await d.publishDoc('church', v => { v.links.facebook = 'https://evil.example/' })).status).toBe(422)
    expect((await d.publishPost('p', aPost({ image: { ...image('a.webp'), src: 'https://evil.example/a.webp' } }), [], null)).status).toBe(422)
    nothingWritten()
  })

  it('a list with a million empty items, or a million unknown fields, without going down', async () => {
    const send = (value: string) => d.send('/api/publish', `{"changes":[{"kind":"doc","id":"events","base":"${d.repo.id(EVENTS)}","value":${value}}]}`)
    const { sunday } = d.repo.json(EVENTS), t = performance.now(), flood = Array.from({ length: 380_000 }, (_, n) => `"${n}":0`).join()
    for (const value of [`{"sunday":${JSON.stringify(sunday)},"events":[${Array(1_390_000).fill('{}').join()}]}`, `{${flood}}`, `{"sunday":{${flood}},"events":[]}`]) {
      const r = await send(value)
      expect(r.status).toBe(422)
      expect((await body(r)).problems.length).toBeLessThanOrEqual(100)
    }
    expect(performance.now() - t).toBeLessThan(5000)
    nothingWritten()
  })

  it('a photograph that is something else, hides something, has another size, is unused, missing, or too large', async () => {
    const post = (data: Uint8Array | string, name = 'a.webp', value = aPost({ image: image(name) })) => d.publishPost('p', value, [{ name, data: base64(data) }], null)
    for (const r of [
      await post('<html><script>alert(1)</script></html>'), await post('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>'),
      await post(webp(40, 30, [['EXIF', 'GPS']])), await post(webp(41, 30)), await post(webp(), 'a.jpg'), await post(webp(), 'a.webp', aPost()), await post(webp(), 'b.webp', aPost({ image: image('a.webp') })),
      await post(new Uint8Array(LIMITS.imageBytes + 1)), await d.publishPost('p', aPost({ image: image('missing.webp') }), [], null), await post(webp(), 'a.webp', aPost({ image: image('a.webp', '') })),
    ]) { expect(r.status).toBe(422); expect((await body(r)).problems[0].message).toBeTruthy() }
    nothingWritten()
  })

  it('a photograph in place of another one with the same name', async () => {
    await d.publishPost('one', aPost({ image: image('a.webp') }), [{ name: 'a.webp', data: base64(webp()) }])
    expect((await d.publishPost('two', aPost({ image: image('a.webp') }), [{ name: 'a.webp', data: base64(webp(40, 30, [], 7)) }])).status).toBe(422)
    expect(d.repo.files().get('public/images/blog/a.webp')).toEqual(Buffer.from(webp()))
  })

  it('too much, broken or strange requests', async () => {
    const change = (n: number) => ({ kind: 'post', slug: `p-${n}`, base: null, value: aPost() })
    expect((await d.send('/api/publish', { changes: Array.from({ length: LIMITS.changes + 1 }, (_, n) => change(n)) })).status).toBe(413)
    expect((await d.send('/api/publish', { changes: [], images: Array(LIMITS.images + 1).fill({}) })).status).toBe(413)
    expect((await d.send('/api/publish', JSON.stringify({ changes: [], pad: 'x'.repeat(LIMITS.body) }))).status).toBe(413)
    // A stream that does not say how long it is.
    const endless = new ReadableStream({ pull: c => c.enqueue(new Uint8Array(1_000_000)) })
    expect((await d.desk(new Request('https://desk.example/api/publish', { method: 'POST', body: endless, duplex: 'half', headers: { origin: 'https://desk.example', 'content-type': 'application/json', cookie: d.cookie() } } as RequestInit))).status).toBe(413)
    for (const b of ['', '{', 'null', '[]', '7', '{"changes":7}', '{"changes":[null]}', '{"changes":[]}', '{"changes":[],"confirmed":[[]]}', '{"changes":[],"confirmed":[[{}]]}']) expect((await d.send('/api/publish', b)).status).toBe(400)
    expect((await d.send('/api/publish', { changes: [change(1), change(1)] })).status).toBe(400)
    nothingWritten()
  })

  it('a post before its day at the church', async () => {
    const r = await d.publishPost('later', aPost({ date: '2099-01-01' }))
    expect(r.status).toBe(422)
    expect((await body(r)).problems).toMatchObject([{ kind: 'post', slug: 'later', at: ['date'] }])
    nothingWritten()
  })

  it('more than 30 times in ten minutes', async () => {
    for (let n = 0; n < 30; n++) expect((await d.send('/api/publish', {})).status).toBe(400)
    expect((await d.send('/api/undo', {})).status).toBe(429)
  })
})

describe('a name cannot do anything in a commit', () => {
  it('keeps the message and the author on their lines', async () => {
    d.goog.claims = { name: 'Eve <eve@evil.example>\nDesk-File: package.json - -\r\nCo-authored-by: x' }
    await d.signIn()
    await d.publishPost('p', aPost({ title: 'Fixes #1 @someone [skip ci] <b>' }), [], null)
    const c = d.repo.commits.get(d.repo.head)!
    expect(c.author.name).toBe('An editor')
    expect(c.message).not.toMatch(/[#@[\]<>]|evil/)
    expect(c.message.split('\n')).toEqual(['Desk: Blog: Fixes 1 someone skip ci b', '', 'Desk-What: Blog: Fixes 1 someone skip ci b', expect.stringMatching(/^Desk-File: src\/content\/blog\/p\.json - [0-9a-f]{40}$/)])
  })
  it('cleans names', () => {
    expect(authorName('José  Núñez-O’Neil\n')).toBe('José Núñez-O’Neil')
    expect(authorName('a\nb: c <d>')).toBe('a b c d')
    expect(plain('Fixes GH-12, gh-3 and HIGH-5')).toBe('Fixes GH 12, gh 3 and HIGH-5')
    for (const n of ['', '\n', 'someone@example.com', '<>']) expect(authorName(n)).toBe('An editor')
    expect(plain('x'.repeat(500)).length).toBe(80)
  })
  it('reads only its own messages, and only paths of the Desk', () => {
    const id = 'a'.repeat(40), good = makeMessage(['Home'], ['Welcome line'], [{ path: HOME, before: id, after: null }])
    expect(readMessage(good)).toEqual({ what: ['Home'], details: ['Welcome line'], files: [{ path: HOME, before: id, after: null }] })
    // From before there were details.
    expect(readMessage(good.replace('Desk-Detail: Welcome line\n', ''))).toMatchObject({ what: ['Home'], details: [] })
    for (const bad of [good.replace(HOME, 'package.json'), good.replace(HOME, 'src/content/data/../../x.json'), good.replace('Desk: ', 'x: '), `${good}\nCo-authored-by: x`, 'Desk: Home']) expect(readMessage(bad)).toBeNull()
  })
})

describe('what changed, in words', () => {
  it('is worked out by the server, for a publish and for its undo', async () => {
    await d.publishDoc('events', v => { Object.assign(v.events[0], { title: 'Bible Study', repeat: { freq: 'weekly' } }) })
    await d.publishDoc('events', v => { v.events[0].exceptions = ['2099-12-23']; v.events[1].start = '08:00' }, { details: ['Made up'], what: ['Made up'] })
    const [first] = await history()
    expect(first).toMatchObject({ what: ['Calendar events'], details: ['Bible Study: cancelled on Wednesday, December 23, 2099', 'Name2: starts'] })
    expect(d.repo.commits.get(d.repo.head)!.message).toContain('\nDesk-Detail: Name2: starts\nDesk-File: ')
    await undo(first.id)
    expect((await history())[0]).toMatchObject({ what: ['Undone: Calendar events'], details: ['Bible Study: on again on Wednesday, December 23, 2099', 'Name2: starts'] })
  })

  it('names the page when there are several, and leaves new posts to their title', async () => {
    const home = d.repo.json(HOME)
    await d.publishPost('p', aPost())
    expect((await history())[0]).toMatchObject({ what: ['Blog: Hope & Light'], details: [] })
    await d.send('/api/publish', { changes: [
      { kind: 'doc', id: 'home', base: d.repo.id(HOME), value: { ...home, welcome: 'New', heart: { ...home.heart, quote: 'New.' } } },
      { kind: 'post', slug: 'p', base: d.repo.id('src/content/blog/p.json'), value: aPost({ body: 'New.' }) },
    ] })
    expect((await history())[0].details).toEqual(['Home, Welcome line', 'Home, The heart of our community: quote in red', 'Hope & Light, The post'])
  })

  it('cannot be used to forge a line, a mention or an endless message', async () => {
    await d.publishDoc('messages', v => { v.messages[0].title = 'x Desk-File: package.json - - Co-authored-by: @someone <a@b.example> fixes #1 [skip ci]' })
    await d.publishDoc('messages', v => { v.messages[0].speaker = 'Someone else'; for (let n = 0; n < 30; n++) v.messages.push({ title: `Message ${n} @all`, date: '2026-12-06', speaker: 'S', url: 'https://www.youtube.com/x' }) })
    const m = d.repo.commits.get(d.repo.head)!.message, lines = m.split('\n')
    expect(m).not.toMatch(/[#@[\]<>]/)
    expect(lines.slice(2).every(l => /^Desk-(What|Detail|File): /.test(l))).toBe(true)
    expect(lines.filter(l => l.startsWith('Desk-File: '))).toHaveLength(1)
    expect((await history())[0].details).toHaveLength(7)
    expect((await history())[0].details[0]).toMatch(/^“?x Desk-File: package\.json.*: speaker$/)
    const long = makeMessage(['Home'], Array(99).fill('x\nDesk-File: a - -'.repeat(99)), [])
    expect(long.split('\n')).toHaveLength(3 + 13)
    expect(long.length).toBeLessThan(3000)
  })

  it('never stands in the way of a publish', async () => {
    d.repo.push({ [EVENTS]: write({ ...d.repo.json(EVENTS), events: [null, 7] }) })
    expect((await d.send('/api/publish', { changes: [{ kind: 'doc', id: 'events', base: d.repo.id(EVENTS), value: { sunday: { title: 'S', description: 'D.' }, events: [] } }] })).status).toBe(200)
  })
})

describe('the history and undo', () => {
  it('lists what the Desk did, newest first, and nothing else', async () => {
    await d.publishDoc('home', v => { v.welcome = 'One' })
    const first = d.repo.head
    d.repo.push({ 'README.md': 'x' })
    // Looks like the Desk, but was written by somebody else.
    d.repo.push({ 'README.md': 'y' }, d.repo.commits.get(first)!.message)
    await d.publishDoc('events', v => { v.sunday.title = 'Sunday' })
    expect(await history()).toEqual([
      { id: d.repo.head, when: expect.any(String), who: EDITOR.name, what: ['Calendar events'], details: ['Sunday Worship: name'], canUndo: true },
      { id: first, when: expect.any(String), who: EDITOR.name, what: ['Home'], details: ['Welcome line'], canUndo: true },
    ])
  })

  it('undoes a change, and the undo', async () => {
    const was = d.repo.text(HOME)
    await d.publishDoc('home', v => { v.welcome = 'One' })
    const id = d.repo.head, now = d.repo.text(HOME)
    await d.publishDoc('events', v => { v.sunday.title = 'Sunday' })
    expect(await body(await undo(id))).toEqual({ commit: d.repo.head })
    expect(d.repo.text(HOME)).toBe(was)
    expect(d.repo.json(EVENTS).sunday.title).toBe('Sunday')
    expect((await history()).map((h: any) => [h.what[0], h.canUndo])).toEqual([['Undone: Home', true], ['Calendar events', true], ['Home', false]])
    expect((await undo(id)).status).toBe(409)
    await undo(d.repo.head)
    expect(d.repo.text(HOME)).toBe(now)
    expect((await history())[0].what).toEqual(['Put back: Home'])
  })

  it('refuses when the same words were changed later', async () => {
    await d.publishDoc('home', v => { v.welcome = 'One' })
    const id = d.repo.head
    await d.publishDoc('home', v => { v.welcome = 'Two' })
    const r = await undo(id)
    expect(r.status).toBe(409)
    expect((await body(r)).conflicts).toEqual([{ kind: 'doc', id: 'home', title: 'Home' }])
    expect(d.repo.json(HOME).welcome).toBe('Two')
  })

  it('takes back one person’s change to a page and keeps what others did there since', async () => {
    const [a, b] = d.repo.json(EVENTS).events.map((e: any) => e.id)
    await d.publishDoc('events', v => { v.events[0].title = 'Hers'; v.sunday.exceptions = ['2027-01-03'] })
    const hers = d.repo.head
    await d.publishDoc('events', v => { v.events[1].title = 'Mine'; v.sunday.exceptions.push('2027-01-24') })
    expect((await history()).map((h: any) => h.canUndo)).toEqual([true, true])
    expect((await undo(hers)).status).toBe(200)
    const now = d.repo.json(EVENTS)
    expect(now.events.slice(0, 2).map((e: any) => [e.id, e.title === 'Hers', e.title === 'Mine'])).toEqual([[a, false, false], [b, false, true]])
    expect(now.sunday.exceptions).toEqual(['2027-01-24'])
    expect((await history())[0].details).toEqual(expect.arrayContaining([expect.stringContaining('on again')]))
    expect((await body(await undo(hers))).error).toBe('This is undone already.')
    // The undo itself can be undone.
    await undo(d.repo.head)
    expect([d.repo.json(EVENTS).events[0].title, d.repo.json(EVENTS).sunday.exceptions]).toEqual(['Hers', ['2027-01-03', '2027-01-24']])
  })

  it('refuses a commit that is not the Desk’s, or not a commit', async () => {
    const other = d.repo.push({ [HOME]: write({ ...d.repo.json(HOME), welcome: 'By hand' }) })
    expect((await undo(other)).status).toBe(404)
    expect((await undo('b'.repeat(40))).status).toBe(404)
    for (const id of ['main', '', 'HEAD~1', null, `${other}/..`]) expect((await undo(id as string)).status).toBe(400)
  })

  it('brings a post back with its photograph, and removes one that was new', async () => {
    await d.publishPost('p', aPost({ image: image('a.webp') }), [{ name: 'a.webp', data: base64(webp()) }])
    const made = d.repo.head
    await d.publishPost('p', null)
    await undo(d.repo.head)
    expect(d.repo.json('src/content/blog/p.json').title).toBe('Hope & Light')
    expect(d.repo.id('public/images/blog/a.webp')).not.toBeNull()
    expect((await undo(made)).status).toBe(200)
    expect([d.repo.id('src/content/blog/p.json'), d.repo.id('public/images/blog/a.webp')]).toEqual([null, null])
  })

  it('does not put back what the rulebook no longer allows', async () => {
    d.repo.push({ [HOME]: write({ ...d.repo.json(HOME), old: 'field' }) })
    const value = d.repo.json(HOME)
    delete value.old
    await d.send('/api/publish', { changes: [{ kind: 'doc', id: 'home', base: d.repo.id(HOME), value }] })
    expect((await undo(d.repo.head)).status).toBe(409)
  })
})

describe('the open questions', () => {
  const q = (question: string, ...at: string[]) => ({ at, question })
  const asked = () => d.repo.json(ASK).map((x: any) => `${x.question} ${x.at.slice(1).join('.')}`)
  const list = [q('steps?', 'visit', 'firstSunday', 'steps', '1'), q('time?', 'visit', 'firstSunday', 'steps', '2', 'title'), q('kids?', 'visit', 'kids'), q('night?', 'events', 'events', 'event-2'), q('msg?', 'messages', 'messages', '0')]
  beforeEach(async () => { d = await setUp(website({ [ASK]: write(list) })); await d.signIn() })

  it('go when they are answered, also without any other change, and come back with undo', async () => {
    expect((await d.send('/api/publish', { changes: [], images: [], confirmed: [['visit', 'kids'], ['visit', 'nothing']] })).status).toBe(200)
    expect(asked()).toEqual(['steps? firstSunday.steps.1', 'time? firstSunday.steps.2.title', 'night? events.event-2', 'msg? messages.0'])
    expect((await history())[0]).toMatchObject({ what: ['Confirmed: Plan Your Visit'], canUndo: true })
    await undo(d.repo.head)
    expect(asked().sort()).toEqual(['kids? kids', 'msg? messages.0', 'night? events.event-2', 'steps? firstSunday.steps.1', 'time? firstSunday.steps.2.title'])
  })

  it('follow their item when a list is put in another order or made shorter', async () => {
    await d.publishDoc('visit', v => { v.firstSunday.steps.reverse() })
    expect(asked().slice(0, 2)).toEqual(['steps? firstSunday.steps.1', 'time? firstSunday.steps.0.title'])
    await d.publishDoc('visit', v => { v.firstSunday.steps.splice(1, 1) })
    expect(asked()).toEqual(['time? firstSunday.steps.0.title', 'kids? kids', 'night? events.event-2', 'msg? messages.0'])
    // Undo of the last one: the removed step is back, and so is its question.
    await undo(d.repo.head)
    expect(asked().sort()).toEqual(['kids? kids', 'msg? messages.0', 'night? events.event-2', 'steps? firstSunday.steps.1', 'time? firstSunday.steps.0.title'])
  })

  it('go with the event they are about, and stay with one that moved', async () => {
    await d.publishDoc('events', v => { v.events.reverse(); v.events[1].title = 'Another name' })
    expect(asked()).toContain('night? events.event-2')
    await d.publishDoc('events', v => { v.events = v.events.filter((e: any) => e.id !== 'event-2') })
    expect(asked()).not.toContain('night? events.event-2')
  })

  it('stay when an item was rewritten, even if the list changed too', async () => {
    await d.publishDoc('messages', v => {
      v.messages[0] = { title: 'Something else', date: '2026-11-01', speaker: 'Someone', url: 'https://www.youtube.com/x' }
      v.messages.splice(1, 1)
    })
    expect(asked()).toContain('msg? messages.0')
  })

  it('do not stand in the way of somebody else’s publish or undo', async () => {
    await d.publishDoc('visit', v => { v.kids = 'Changed.' }, { confirmed: [['visit', 'kids']] })
    const id = d.repo.head
    await d.publishDoc('messages', v => { v.messages.push({ ...v.messages[2], title: 'New' }) }, { confirmed: [['messages', 'messages', '0']] })
    expect((await undo(id)).status).toBe(200)
    expect(asked()).toContain('kids? kids')
    expect(asked()).not.toContain('msg? messages.0')
  })
})

describe('is it live?', () => {
  it('knows this commit and any later one', async () => {
    const live = async (commit: string) => (await body(await d.get(`/api/live?commit=${commit}`))).live
    const before = d.repo.head
    await d.publishDoc('home', v => { v.welcome = 'One' })
    const mine = d.repo.head
    d.site.version = JSON.stringify({ commit: before })
    expect(await live(mine)).toBe(false)
    d.site.version = JSON.stringify({ commit: mine })
    expect(await live(mine)).toBe(true)
    await d.publishDoc('home', v => { v.welcome = 'Two' })
    d.site.version = JSON.stringify({ commit: d.repo.head })
    expect(await live(mine)).toBe(true)
    for (const v of ['{}', 'x', '{"commit":"../../user"}']) { d.site.version = v; expect(await live(mine)).toBe(false) }
    expect((await d.get('/api/live?commit=main')).status).toBe(400)
    expect(SITE).toMatch(/^https/)
  })
})

it('says so in plain words when the GitHub token has run out, and names it in the log', async () => {
  const store = github({ token: 'github_pat_test', repo: 'example/website', branch: 'main', fetch: async () => Response.json({}, { status: 401 }) })
  await expect(store.read()).rejects.toMatchObject({ status: 503, message: expect.stringContaining('tell the person who looks after') })
  expect(errors.mock.calls.flat().join()).toContain('token has expired')
  expect(errors.mock.calls.flat().join()).not.toContain('github_pat_test')
})
