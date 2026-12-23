/**
 * The main path through the Desk in a real browser: sign in, change things, publish, look at the
 * files, undo, two people at once, a sign-in that runs out, a reload.
 *
 *   npm run test:e2e          (in desk/; from the root: npm run desk:test does this too)
 *
 * It works on a copy of the words in a temporary folder and never touches this repository.
 * It needs Google Chrome and the package playwright-core, which is not part of the project. Without
 * them it says so and stops without an error. To have it: npm install --no-save playwright-core,
 * or DESK_BROWSER=/a/folder/that/has/it. SHOTS=/some/folder keeps a picture of each step.
 */
import assert from 'node:assert/strict'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = fileURLToPath(new URL('..', import.meta.url)), SITE = resolve(HERE, '..')
const skip = why => { console.log(`○ The browser test was skipped: ${why}\n  How to have it: see the top of desk/tests/e2e.mjs.`); process.exit(0) }

let browser
try {
  const { chromium } = createRequire(join(process.env.DESK_BROWSER ? resolve(process.env.DESK_BROWSER) : HERE, 'x.js'))('playwright-core')
  browser = await chromium.launch({ channel: 'chrome' })
} catch (e) { skip(e.code === 'MODULE_NOT_FOUND' ? 'playwright-core is not installed.' : 'Google Chrome could not be started.') }

const copy = mkdtempSync(join(tmpdir(), 'desk-e2e-')), { SHOTS } = process.env
let server, step = 'start'
const tidyUp = async () => { await browser.close(); await server?.close(); rmSync(copy, { recursive: true, force: true }) }
const late = setTimeout(async () => { console.error(`✗ Not finished after a minute, at: ${step}`); await tidyUp(); process.exit(1) }, 60_000)

const file = name => join(copy, 'src/content', name), read = name => JSON.parse(readFileSync(file(name), 'utf8'))
const list = dir => (existsSync(join(copy, dir)) ? readdirSync(join(copy, dir)) : [])
const said = []
async function person(width, height) {
  const context = await browser.newContext({ viewport: { width, height }, timezoneId: 'America/Chicago' }), page = await context.newPage()
  page.setDefaultTimeout(6000)
  page.on('pageerror', e => said.push(e.message))
  // 401 and 409 are part of the test; the browser reports them as errors.
  page.on('console', m => { if (m.type() === 'error' && !/status of (?:401|409)/.test(m.text())) said.push(`${m.text()} ${m.location().url}`) })
  const button = (name, exact = false) => page.getByRole('button', { name, exact }), link = (name, exact = false) => page.getByRole('link', { name, exact })
  const field = (name, exact = true) => page.getByLabel(name, { exact })
  return {
    page, context, button, link, field,
    async open(path) { await page.goto(new URL(path, address).href); if (await link('Try it on this computer').isVisible().catch(() => false)) await link('Try it on this computer').click(); await page.getByRole('heading', { level: 1 }).waitFor() },
    async save() { await button('Save to this computer').click(); await page.getByText('Saved on this computer').waitFor() },
    async look(name) {
      if (SHOTS) { mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: join(SHOTS, `${width}-${name}.png`), fullPage: true }) }
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name}: the page scrolls sideways at ${width} px`)
    },
  }
}
const until = async (test, what) => { for (let n = 0; n < 60; n++) { if (test()) return; await new Promise(r => setTimeout(r, 100)) } assert.fail(`Did not happen: ${what}`) }
const does = name => { step = name; console.log(`  ${name}`) }
/** A day some days from now, at the church. */
const day = n => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago' }).format(Date.now() + n * 86_400_000)

let address
try {
  cpSync(join(SITE, 'src/content/data'), file('data'), { recursive: true })
  const church = read('data/church.json'), words = read('data/home.json'), asked = read('data/to-confirm.json').length
  process.env.DESK_CONTENT_DIR = copy
  const { createServer } = await import('vite')
  server = await createServer({ root: HERE, configFile: join(HERE, 'vite.config.ts'), logLevel: 'error', server: { port: 5297, strictPort: false }, cacheDir: join(copy, '.vite') })
  await server.listen()
  address = server.resolvedUrls.local[0]

  const a = await person(1280, 800)
  does('signs in')
  await a.page.goto(address)
  await a.link('Try it on this computer').click()
  await a.page.getByRole('heading', { name: /^Good/ }).waitFor()
  await a.look('start')

  does('changes a sentence and the service time')
  await a.open('/page/home')
  await a.field('Welcome line').fill('Come in and sit down.')
  await a.open('/page/church')
  await a.field('Starts').fill('10:30')
  assert.equal(await a.field('Ends').inputValue(), '12:00', 'the end moves along')
  await a.page.getByText('so it still takes an hour and a half').waitFor()
  await a.button(/^Done/).click()
  await a.page.getByText('Sundays, 10:30am to noon (an hour and a half)').waitFor()
  assert.match(await a.page.locator('main').innerText(), /10:30am[^]*Come in and sit down\./)

  does('adds an event, and a monthly one with a date to skip')
  await a.open('/calendar/new')
  await a.field('Name').fill('Choir Practice')
  await a.field('Date').fill(day(5))
  await a.field('Starts', false).fill('18:00')
  // Not added yet: it has to be on Review all the same, as a new event or as an unfinished one.
  await a.field('Date').fill('')
  await a.link('Review', true).click()
  await a.page.getByText('New event, not on the calendar yet: Choir Practice').waitFor()
  await a.link('Finish it').click()
  await a.field('Date').fill(day(5))
  await a.link('Review', true).click()
  await a.page.getByRole('heading', { name: 'New event: Choir Practice' }).waitFor()
  await a.open('/calendar')
  await a.link('Add an event', true).click()
  await a.field('Name').fill('Garden Morning')
  await a.field('Date').fill(day(12))
  await a.field(/^Every month on the/).first().check()
  await a.field('Dates it does not take place').selectOption({ index: 2 })
  await a.look('event')
  await a.button('Add it to the calendar').click()
  await a.page.getByRole('heading', { name: 'Calendar', exact: true }).waitFor()

  does('calls off a Sunday, and an event with one date')
  const [sunday] = await a.page.evaluate(() => [...document.querySelectorAll('.coming button')].map(b => b.getAttribute('aria-label')).filter(l => l.startsWith('Cancel Sunday Worship')))
  await a.button(sunday, true).click()
  await a.button(sunday.replace('Cancel', 'Put back'), true).waitFor()
  await a.button(/^Cancel Choir Practice/).click()
  await a.look('calendar')

  does('adds a message and answers a question')
  await a.link('Back to the start').click()
  await a.link('Add a recent message', true).click()
  await a.field('Title').fill('A Test Message')
  await a.field('Speaker').fill('Test Speaker')
  await a.field('Link to the video').fill('www.facebook.com/watch/?v=123')
  await a.link('Back to the start').click()
  if (asked) await a.button('Yes, this is right').first().click()

  does('writes a post with a photograph')
  await a.button('Write a blog post').click()
  await a.field('Title').fill('A Morning in the Hills')
  // A picture of nothing: two colours, drawn here.
  const picture = await a.page.evaluate(() => { const c = Object.assign(document.createElement('canvas'), { width: 2000, height: 1200 }), p = c.getContext('2d'), g = p.createLinearGradient(0, 0, 0, 1200); g.addColorStop(0, '#2b4a6b'); g.addColorStop(1, '#f7e3bf'); p.fillStyle = g; p.fillRect(0, 0, 2000, 1200); return c.toDataURL('image/jpeg').split(',')[1] })
  await a.page.locator('input[type=file]').setInputFiles({ name: 'hills.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(picture, 'base64') })
  await a.field('Describe the photo for someone who cannot see it').fill('An evening sky.')
  await a.field('In one or two sentences').fill('A made-up post to try the Desk.')
  await a.field('The post').fill('The first paragraph.\n\nSome words')
  for (const _ of 'Some words') await a.field('The post').press('Shift+ArrowLeft')
  await a.button('Bold', true).click()
  assert.equal(await a.page.locator('.look strong').innerText(), 'Some words')
  await a.look('post')
  // Not before its day: the files are public.
  await a.field('Date').fill(day(3))
  await a.button(/^Done/).click()
  await a.page.getByText('This day is still to come').waitFor()
  await a.field('Date').fill(day(0))

  does('keeps all of it through a reload')
  await a.page.reload()
  assert.equal(await a.field('Title').inputValue(), 'A Morning in the Hills')
  await a.page.locator('.look img[src^="blob:"]').waitFor()

  does('reviews and publishes')
  await a.button(/^Done/).click()
  await a.look('review')
  await a.save()
  assert.equal(read('data/home.json').welcome, 'Come in and sit down.')
  assert.deepEqual(read('data/church.json').service, { start: '10:30', end: '12:00' })
  const events = read('data/events.json').events
  assert.deepEqual(events.find(e => e.id === 'choir-practice'), { id: 'choir-practice', title: 'Choir Practice', date: day(5), start: '18:00', location: '{address}', category: 'community', cancelled: true })
  assert.equal(read('data/events.json').sunday.exceptions.length, 1)
  const monthly = events.find(e => e.id === 'garden-morning')
  assert.equal(monthly.repeat.freq, 'monthly'); assert.equal(monthly.exceptions.length, 1)
  assert.equal(read('data/messages.json').messages[0].url, 'https://www.facebook.com/watch/?v=123')
  assert.equal(read('data/to-confirm.json').length, Math.max(0, asked - 1))
  const post = read('blog/a-morning-in-the-hills.json')
  assert.equal(post.body, 'The first paragraph.\n\n**Some words**')
  assert.deepEqual(list('public/images/blog'), [post.image.src.split('/').pop()])

  does('undoes it from the history')
  await a.button(/^Undo: /).first().click()
  await a.page.getByText('This takes back:').waitFor()
  await a.button('Yes, undo it').click()
  await until(() => !list('src/content/blog').length, 'the post is gone')
  await a.page.getByText('Undone: ').first().waitFor()
  assert.deepEqual([read('data/church.json'), read('data/home.json'), read('data/to-confirm.json').length, list('public/images/blog')], [church, words, asked, []])

  does('joins the work of two people, and asks where both changed the same words')
  const b = await person(390, 844)
  for (const [who, welcome, other, text] of [[a, 'Mine.', 'Who we are', 'Mine only.'], [b, 'Theirs.', 'Beside the photograph', 'Theirs only.']]) {
    await who.open('/page/home')
    await who.field('Welcome line').fill(welcome)
    await who.field(other).fill(text)
    await who.button(/^Done/).click()
  }
  await b.look('review')
  await b.save()
  await a.button('Save to this computer').click()
  await a.page.getByText('Someone else changed the same words').waitFor()
  await a.look('two-versions')
  await a.field(/^Yours/).check()
  await a.button('Keep what I chose').click()
  await a.save()
  const joined = read('data/home.json')
  assert.deepEqual([joined.welcome, joined.heart.who, joined.heart.path], ['Mine.', 'Mine only.', 'Theirs only.'])

  does('keeps the work when the sign-in runs out')
  await b.open('/page/watch')
  await b.field('Text').fill('Written before the sign-in ran out.')
  await b.context.clearCookies()
  await b.button(/^Done/).click()
  await b.button('Save to this computer').click()
  await b.page.getByRole('heading', { name: 'Please sign in again' }).waitFor()
  await b.look('sign-in-again')
  await b.button('Go on, on this computer').click()
  await b.page.getByText('Written before the sign-in ran out.').waitFor()
  await b.save()
  assert.equal(read('data/watch.json').live.text, 'Written before the sign-in ran out.')

  assert.deepEqual(said, [], 'the browser reported errors')
  console.log('✓ The main path works in a real browser.')
} catch (e) {
  console.error(`✗ Failed at: ${step}\n`, e)
  process.exitCode = 1
} finally { clearTimeout(late); await tidyUp() }
