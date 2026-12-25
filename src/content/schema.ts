/**
 * Which words of the website can be edited, and what counts as valid.
 *
 * This one file is read by three programs: the website's tests, the Desk's server (which refuses
 * anything that does not pass) and the Desk's forms. Pure TypeScript with no imports, so all three
 * can use it. The words themselves are in src/content/data/*.json and src/content/blog/*.json; an
 * editable file holds exactly the fields listed here and nothing else.
 *
 * {tokens} in a text are filled in from the church facts, so a new service time is changed once:
 *   {time} 9am · {times} Sundays at 9am · {end} 10:30am · {early} 8:45am, a quarter of an hour before ·
 *   {address} the full address
 */

export type Field =
  | (Base & { type: 'text'; max?: number })
  | (Base & { type: 'long'; max?: number })
  /** Blog text: paragraphs, headings, bold, italic, links, lists, quotes. Never HTML. */
  | (Base & { type: 'markdown'; max?: number })
  | (Base & { type: 'url'; hosts?: string[] })
  | (Base & { type: 'date' })
  | (Base & { type: 'time' })
  | (Base & { type: 'choice'; options: { value: string; label: string }[] })
  | (Base & { type: 'switch' })
  /** A picture uploaded in the Desk: { src, width, height, alt }. */
  | (Base & { type: 'image' })
  /** { freq: 'weekly' } or { freq: 'monthly', weekday, nth }; absent = once. */
  | (Base & { type: 'repeat' })
  /** A list of dates (YYYY-MM-DD). */
  | (Base & { type: 'dates' })
  /** A list of plain texts. */
  | (Base & { type: 'texts'; min?: number; max?: number; item: string; long?: boolean })
  | (Base & { type: 'group'; fields: Field[] })
  /** A list of groups; `title` is the field that names an item. */
  | (Base & { type: 'list'; min?: number; max?: number; item: string; title: string; fields: Field[] })

interface Base {
  key: string
  label: string
  help?: string
  /** May be left out. Everything else must be filled in. */
  optional?: boolean
  /** {tokens} may be used. */
  tokens?: boolean
  /** Shown beside the field: words to take special care with. */
  care?: string
}

export interface Doc {
  id: string
  title: string
  /** One line for the editor: what this is. */
  about: string
  /** Page on the website where it shows. */
  path: string
  fields: Field[]
}

export const TOKENS = ['time', 'times', 'end', 'early', 'address'] as const
export type Token = (typeof TOKENS)[number]

const FACEBOOK = ['www.facebook.com', 'facebook.com', 'm.facebook.com', 'fb.watch', 'fb.me']
const VIDEO = [...FACEBOOK, 'www.youtube.com', 'youtube.com', 'youtu.be', 'vimeo.com']
const MAPS = ['maps.app.goo.gl', 'goo.gl', 'www.google.com', 'maps.google.com', 'maps.apple.com']

const text = (key: string, label: string, more: Partial<Extract<Field, { type: 'text' }>> = {}): Field => ({ type: 'text', key, label, max: 120, ...more })
const long = (key: string, label: string, more: Partial<Extract<Field, { type: 'long' }>> = {}): Field => ({ type: 'long', key, label, max: 700, tokens: true, ...more })
const BELIEFS = 'What the church believes. Please agree changes here with the pastor first.'

/** Title in the menu, opening line, and what search results show of a page. */
const page = (line = true): Field => ({
  type: 'group', key: 'page', label: 'The page itself',
  fields: [
    text('title', 'Title', { max: 40, help: 'Large at the top of the page, and in the menu.' }),
    ...(line ? [text('line', 'Line under the title', { max: 120, optional: true })] : []),
    text('search', 'Title for Google', { max: 60, optional: true, tokens: true, help: 'The headline in search results and the name of the browser tab, before the church’s name. Say what people look for, best in fewer than 30 letters: the name needs the other half of the room. Empty: the title above.' }),
    long('description', 'Description for Google', { max: 200, help: 'Shown in search results. Visitors do not see it on the page.' }),
  ],
})

export const docs: Doc[] = [
  {
    id: 'church', title: 'Service time, address and links', about: 'The facts. Change one here and it changes on every page and in the calendar.', path: '/',
    fields: [
      {
        type: 'group', key: 'service', label: 'Sunday service', help: 'No service on one Sunday? Cancel that date on the Calendar instead.', fields: [
          { type: 'time', key: 'start', label: 'Starts' },
          { type: 'time', key: 'end', label: 'Ends' },
        ],
      },
      {
        type: 'group', key: 'address', label: 'Address', help: 'After a move, also rewrite the questions about the way, the bus and the service in Spanish on Plan Your Visit.', fields: [
          text('street', 'Street', { max: 60 }), text('city', 'City', { max: 40 }), text('region', 'State', { max: 2 }), text('postalCode', 'ZIP code', { max: 10 }),
          { type: 'url', key: 'mapsUrl', label: 'Map link', hosts: MAPS, help: 'In Google Maps: Share, then Copy link.' },
        ],
      },
      {
        type: 'group', key: 'links', label: 'Facebook', fields: [
          { type: 'url', key: 'facebook', label: 'Facebook page', hosts: FACEBOOK },
          { type: 'url', key: 'facebookVideos', label: 'All videos on Facebook', hosts: FACEBOOK },
        ],
      },
    ],
  },
  {
    id: 'home', title: 'Home', about: 'The first page visitors see.', path: '/',
    fields: [
      text('welcome', 'Welcome line', { max: 60 }),
      {
        type: 'group', key: 'heart', label: 'The heart of our community', fields: [
          text('heading', 'Heading', { max: 60 }), long('who', 'Who we are', { max: 260, help: 'Set very large, so keep it short.' }), long('path', 'Beside the photograph', { max: 200 }), long('quote', 'Quote in red', { max: 200 }),
        ],
      },
      {
        type: 'group', key: 'gather', label: 'Two ways to join', fields: [
          text('heading', 'Heading', { max: 60 }), long('intro', 'Introduction', { max: 200 }),
          text('inPersonTitle', 'In person: title', { max: 30 }), long('inPersonText', 'In person: text', { max: 140 }),
          text('onlineTitle', 'Online: title', { max: 30 }), long('onlineText', 'Online: text', { max: 140 }),
        ],
      },
      { type: 'group', key: 'joinUs', label: 'Join us (at the foot of Home and About)', fields: [text('heading', 'Heading', { max: 40 }), long('text', 'Text', { max: 240 })] },
      long('description', 'Description for Google', { max: 200, help: 'Shown in search results. Visitors do not see it on the page.' }),
    ],
  },
  {
    id: 'visit', title: 'Plan Your Visit', about: 'For someone coming for the first time.', path: '/visit',
    fields: [
      page(),
      long('intro', 'Introduction'),
      long('online', 'Watching from home', { max: 240 }),
      {
        type: 'group', key: 'firstSunday', label: 'Your first Sunday', fields: [
          text('heading', 'Heading', { max: 60 }), long('intro', 'Introduction', { max: 200 }),
          {
            type: 'list', key: 'steps', label: 'The morning, step by step', item: 'step', title: 'title', min: 2, max: 8, fields: [
              text('time', 'Time', { max: 20, optional: true, tokens: true, help: 'For example {early} or until {end}. Leave empty if there is no set time.' }), text('title', 'What happens', { max: 40 }), long('text', 'In a sentence or two', { max: 240 }),
            ],
          },
        ],
      },
      long('wear', 'What to wear', { max: 400 }), long('parking', 'Parking', { max: 400 }), long('kids', 'Kids', { max: 400 }), long('accessibility', 'Accessibility', { max: 400, optional: true, help: 'Only what somebody has tried. While this is empty, the page leaves the note out.' }), long('onlineInstead', 'Online instead?', { max: 400 }),
      {
        type: 'list', key: 'questions', label: 'Questions and answers', item: 'question', title: 'q', min: 1, max: 12,
        fields: [text('q', 'Question', { max: 120 }), long('a', 'Answer', { max: 500 })],
      },
    ],
  },
  {
    id: 'about', title: 'About Us', about: 'What the church believes, and its story.', path: '/about',
    fields: [
      page(),
      {
        type: 'group', key: 'beliefs', label: 'Our beliefs', care: BELIEFS, fields: [
          text('heading', 'Heading', { max: 60 }), long('opening', 'Opening', { max: 400 }), long('truthsIntro', 'Line before the truths', { max: 100 }),
          { type: 'texts', key: 'truths', label: 'Core truths', item: 'truth', min: 3, max: 7 },
          long('closing', 'Closing', { max: 500 }),
        ],
      },
      {
        type: 'group', key: 'story', label: 'Our story', fields: [
          text('heading', 'Heading', { max: 60 }), long('opening', 'The story', { max: 900 }), long('quote', 'Quote in red', { max: 240 }),
          text('pastorHeading', 'Heading for the pastor', { max: 40 }), { type: 'texts', key: 'pastor', label: 'About the pastor', item: 'paragraph', long: true, min: 1, max: 5 },
        ],
      },
    ],
  },
  {
    id: 'watch', title: 'Watch & Listen', about: 'Worship online, and recent messages.', path: '/watch',
    fields: [
      page(),
      { type: 'group', key: 'live', label: 'Live on Sundays', fields: [text('heading', 'Heading', { max: 60 }), long('text', 'Text', { max: 400 })] },
      { type: 'group', key: 'messages', label: 'Recent messages', fields: [text('heading', 'Heading', { max: 60 }), long('intro', 'Introduction', { max: 240 })] },
    ],
  },
  {
    id: 'messages', title: 'Recent messages', about: 'Recordings of past Sundays, newest first.', path: '/watch#messages',
    fields: [{
      type: 'list', key: 'messages', label: 'Messages', item: 'message', title: 'title', max: 60, fields: [
        text('title', 'Title', { max: 90 }), { type: 'date', key: 'date', label: 'Sunday it was given' }, text('speaker', 'Speaker', { max: 60 }),
        text('scripture', 'Bible reading', { max: 60, optional: true, help: 'For example Psalm 23.' }),
        { type: 'url', key: 'url', label: 'Link to the video', hosts: VIDEO, help: 'Only a video that stays: Facebook deletes live recordings after 30 days. Upload the message as an ordinary video first, then Share, then Copy link.' },
      ],
    }],
  },
  {
    id: 'calendar', title: 'Calendar page', about: 'The words around the calendar. The events have their own screen.', path: '/calendar',
    fields: [
      page(),
      long('intro', 'Introduction', { max: 300 }), long('empty', 'When nothing else is planned', { max: 200 }),
      text('subscribeHeading', 'Subscribe: heading', { max: 60 }), long('subscribeText', 'Subscribe: text', { max: 300 }),
    ],
  },
  {
    id: 'events', title: 'Calendar events', about: 'Everything on the calendar.', path: '/calendar',
    fields: [
      {
        type: 'group', key: 'sunday', label: 'Sunday Worship', help: 'Every Sunday. The time and place come from the church facts.', fields: [
          text('title', 'Name', { max: 60 }), long('description', 'Description', { max: 300 }), { type: 'dates', key: 'exceptions', label: 'Sundays without a service', optional: true, help: 'The website shows these Sundays as cancelled.' },
        ],
      },
      {
        type: 'list', key: 'events', label: 'Events', item: 'event', title: 'title', max: 200, fields: [
          text('id', 'Permanent name', { max: 60 }),
          text('title', 'Name', { max: 60 }),
          { type: 'date', key: 'date', label: 'Date', help: 'If it repeats, the first time.' },
          { type: 'time', key: 'start', label: 'Starts', optional: true }, { type: 'time', key: 'end', label: 'Ends', optional: true },
          { type: 'repeat', key: 'repeat', label: 'Repeats', optional: true },
          { type: 'date', key: 'until', label: 'Last date', optional: true }, { type: 'dates', key: 'exceptions', label: 'Dates it does not take place', optional: true, help: 'The website shows these dates as cancelled.' },
          text('location', 'Place', { max: 120, optional: true, tokens: true, help: 'Leave as {address} for the church.' }),
          { type: 'switch', key: 'online', label: 'Also on Facebook Live', optional: true, help: 'People’s calendars then get the link to our Facebook page.' },
          long('description', 'Description', { max: 400, optional: true }),
          {
            type: 'choice', key: 'category', label: 'Kind', help: 'A “Special service” or “Worship” on one day, confirmed and with a start time, is named as the next service on every page when its turn comes. Keep its name short: about 30 letters.', options: [
              { value: 'worship', label: 'Worship' }, { value: 'study', label: 'Bible study' }, { value: 'prayer', label: 'Prayer' }, { value: 'community', label: 'Community' }, { value: 'special', label: 'Special service' },
            ],
          },
          { type: 'switch', key: 'draft', label: 'Not confirmed yet', optional: true, help: 'Shows “To be confirmed” and is not sent to people’s phones.' },
          { type: 'switch', key: 'cancelled', label: 'Cancelled', optional: true, help: 'Stays on the calendar, crossed out, so nobody comes for nothing. To call off one date of an event that repeats, use the dates above.' },
        ],
      },
    ],
  },
  {
    id: 'sister-churches', title: 'Sister Churches', about: 'The congregations that share our Sundays.', path: '/sister-churches',
    fields: [
      page(),
      { type: 'group', key: 'together', label: 'Growing together', fields: [text('heading', 'Heading', { max: 60 }), long('text', 'Text', { max: 400 }), long('quote', 'Quote in red', { max: 200 })] },
      { type: 'group', key: 'community', label: 'Our extended community', fields: [text('heading', 'Heading', { max: 60 }), long('intro', 'Introduction', { max: 160 })] },
      {
        type: 'list', key: 'churches', label: 'Churches', item: 'church', title: 'name', min: 1, max: 8, fields: [
          text('name', 'Name', { max: 90 }), text('service', 'When they meet', { max: 120, help: 'In their own language, with the hour, for example: Join us on Sundays at 10am' }),
          { type: 'choice', key: 'lang', label: 'Language of that line', options: [{ value: 'en', label: 'English' }, { value: 'es', label: 'Spanish' }] },
          text('address', 'Address', { max: 120, tokens: true, optional: true }), { type: 'url', key: 'mapsUrl', label: 'Map link', hosts: MAPS, optional: true }, { type: 'url', key: 'facebookUrl', label: 'Facebook page', hosts: FACEBOOK, optional: true },
        ],
      },
    ],
  },
]

/** One blog post: src/content/blog/<slug>.json. The slug is its address: /blog/<slug>. */
export const post: Doc = {
  id: 'post', title: 'Blog post', about: 'A post on the blog.', path: '/blog',
  fields: [
    text('title', 'Title', { max: 90 }), { type: 'date', key: 'date', label: 'Date' }, text('author', 'Written by', { max: 60 }),
    { type: 'long', key: 'summary', label: 'In one or two sentences', max: 220, help: 'Shown in the list of posts and when someone shares the link.' },
    { type: 'image', key: 'image', label: 'Photograph', optional: true },
    { type: 'markdown', key: 'body', label: 'The post', max: 30_000 },
  ],
}

export interface PostImage { src: string; width: number; height: number; alt: string }
export interface Post { title: string; date: string; author: string; summary: string; image?: PostImage; body: string }

/** Something on the site that nobody has confirmed yet: src/content/data/to-confirm.json. */
export interface ToConfirm {
  /** Doc id, then the path to the field, for example ['visit', 'firstSunday', 'steps', '0', 'time'];
   *  a list item with an `id` is named by it: ['events', 'events', 'prayer-night']. */
  at: string[]
  question: string
}

/* ---------------------------------------------------------------------------------------------- */

export const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
/** “index” is refused: /blog/index would be a second page for /blog. */
export const isSlug = (s: unknown): s is string => typeof s === 'string' && s.length <= 80 && SLUG.test(s) && s !== 'index'
/** A title as an address: “Hope & Light” → hope-light */
export const slugify = (s: string): string =>
  s.normalize('NFD').replace(/\p{M}/gu, '').replace(/[’'"]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 70).replace(/-+$/, '')

export const isDate = (s: unknown): s is string => {
  if (typeof s !== 'string' || !/^(?:20\d\d)-\d\d-\d\d$/.test(s)) return false
  const d = new Date(`${s}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s
}
export const isTime = (s: unknown): s is string => typeof s === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(s)
/** Pictures uploaded in the Desk live here and nowhere else. */
export const IMAGE_SRC = /^\/images\/blog\/[a-z0-9-]{1,80}\.(?:webp|jpg)$/

/** A link the site will accept: https, no user name or port, and on one of the hosts if any are listed. */
export function isLink(s: unknown, hosts?: string[]): s is string {
  if (typeof s !== 'string' || s.length > 500 || /[\s<>"'`\\]/.test(s)) return false
  let u: URL
  try { u = new URL(s) } catch { return false }
  return u.protocol === 'https:' && !u.username && !u.password && !u.port && (!hosts || hosts.includes(u.hostname))
}

export interface Problem { at: string[]; message: string }

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
// Control characters (newlines are allowed where the field says so), the marks that flip text direction,
// halves of a character pair, and what XML forbids (the blog's feed would be unreadable).
// eslint-disable-next-line no-control-regex
const UNPRINTABLE = /[\u0000-\u0009\u000B-\u001F\u007F-\u009F\u200E\u200F\u2028-\u202E\u2066-\u2069\uFEFF\uFFFE\uFFFF\p{Cs}]/u

function checkText(v: unknown, max: number, lines: boolean, tokens: boolean): string | undefined {
  if (typeof v !== 'string') return 'Please write something here.'
  if (!v.trim()) return 'Please write something here.'
  if (v.length > max) return `Please shorten this to ${max} characters (now ${v.length}).`
  if (UNPRINTABLE.test(v)) return 'There is a hidden character in this text. Please type it again.'
  if (!lines && v.includes('\n')) return 'Please keep this on one line.'
  if (tokens) {
    for (const [whole, name] of v.matchAll(/\{([^{}]*)\}/g)) if (!(TOKENS as readonly string[]).includes(name!)) return `${whole} is not something the site can fill in.`
    if (/[{}]/.test(v.replace(/\{[^{}]*\}/g, ''))) return 'There is a { or } on its own in this text.'
  }
}

/** Everything wrong with a value, in words an editor can act on. Empty = valid. Unknown keys are refused. */
export function check(fields: Field[], value: unknown, at: string[] = []): Problem[] {
  if (!isObject(value)) return [{ at, message: 'This part is missing.' }]
  const out: Problem[] = []
  // One by one: a list of a hundred thousand is more than push(...list) can take.
  const add = (found: Problem[]) => { for (const p of found) out.push(p) }
  const known = new Set(fields.map(f => f.key))
  add(Object.keys(value).filter(k => !known.has(k)).slice(0, 20).map(k => ({ at: [...at, k], message: 'The site does not know this field.' })))
  for (const f of fields) {
    const v = Object.hasOwn(value, f.key) ? value[f.key] : undefined
    const here = [...at, f.key]
    if (v === undefined) { if (!f.optional) out.push({ at: here, message: 'Please fill this in.' }); continue }
    const say = (message: string | undefined | false) => { if (message) out.push({ at: here, message }) }
    switch (f.type) {
      case 'text': say(checkText(v, f.max ?? 120, false, !!f.tokens)); break
      case 'long': say(checkText(v, f.max ?? 700, false, !!f.tokens)); break
      case 'markdown':
        say(checkText(v, f.max ?? 30_000, true, false)
          ?? (/\]\(\s*<?\/(?:images|assets)\//.test(v as string) && 'One link goes to a picture on this website. Please link to a page instead; a photograph is added above the text.'))
        break
      case 'url': say(!isLink(v, f.hosts) && (f.hosts ? `Please paste a link that starts with https:// and goes to ${f.hosts[0]!.replace(/^www\./, '')}.` : 'Please paste a full link that starts with https://.')); break
      case 'date': say(!isDate(v) && 'Please choose a date.'); break
      case 'time': say(!isTime(v) && 'Please choose a time.'); break
      case 'choice': say(!f.options.some(o => o.value === v) && 'Please choose one.'); break
      case 'switch': say(typeof v !== 'boolean' && 'Please choose yes or no.'); break
      case 'image':
        if (!isObject(v) || typeof v.src !== 'string' || !IMAGE_SRC.test(v.src) || ![v.width, v.height].every(n => Number.isInteger(n) && (n as number) > 0 && (n as number) <= 4000) || Object.keys(v).some(k => !['src', 'width', 'height', 'alt'].includes(k))) say('Please add the photograph again.')
        else { const m = checkText(v.alt, 200, false, false); if (m) out.push({ at: [...here, 'alt'], message: 'Please describe the photograph for people who cannot see it.' }) }
        break
      case 'repeat': {
        const ok = isObject(v) && ((v.freq === 'weekly' && Object.keys(v).length === 1) || (v.freq === 'monthly' && Object.keys(v).length === 3 && [0, 1, 2, 3, 4, 5, 6].includes(v.weekday as number) && [1, 2, 3, 4, 5, -1].includes(v.nth as number)))
        say(!ok && 'Please choose how it repeats.'); break
      }
      case 'dates': say((!Array.isArray(v) || v.length > 200 || !v.every(isDate)) && 'Please choose the dates again.'); break
      case 'texts':
        if (!Array.isArray(v)) { say('This list is missing.'); break }
        // Too long: stop here. Looking at every item of a list with a million of them would take the server down.
        if (v.length > (f.max ?? 50)) { say(`Please keep at most ${f.max ?? 50}.`); break }
        say(v.length < (f.min ?? 0) && `Please keep at least ${f.min}.`)
        v.forEach((t, i) => { const m = checkText(t, f.long ? 700 : 160, false, false); if (m) out.push({ at: [...here, String(i)], message: m }) })
        break
      case 'group': add(check(f.fields, v, here)); break
      case 'list':
        if (!Array.isArray(v)) { say('This list is missing.'); break }
        if (v.length > (f.max ?? 200)) { say(`Please keep at most ${f.max ?? 200}.`); break }
        say(v.length < (f.min ?? 0) && `Please keep at least ${f.min}.`)
        v.forEach((item, i) => add(check(f.fields, item, [...here, String(i)])))
        break
    }
  }
  return out
}

/** Rules between fields that `check` cannot see. */
function checkTogether(id: string, value: Record<string, unknown>): Problem[] {
  const out: Problem[] = []
  if (id === 'church') {
    const s = value.service as { start: string; end: string }
    if (s.end <= s.start) out.push({ at: ['service', 'end'], message: 'The service must end after it starts.' })
  }
  if (id === 'events') {
    const seen = new Set(['sunday-worship', 'all'])
    ;(value.events as { id: string; date: string; start?: string; end?: string; until?: string; repeat?: unknown }[]).forEach((e, i) => {
      const say = (key: string, message: string) => out.push({ at: ['events', String(i), key], message })
      if (!isSlug(e.id)) say('id', 'This event has no valid permanent name.')
      if (seen.has(e.id)) say('id', 'Another event has the same permanent name.')
      seen.add(e.id)
      if (e.end && !e.start) say('start', 'Please choose when it starts.')
      if (e.end && e.start && e.end <= e.start) say('end', 'It must end after it starts. Leave this empty if it runs past midnight.')
      if (e.until && !e.repeat) say('until', 'Only an event that repeats has a last date.')
      if (e.until && e.until < e.date) say('until', 'The last date is before the first.')
    })
  }
  return out
}

/** Check a whole document by id ('home', 'events', …). */
export function checkDoc(id: string, value: unknown): Problem[] {
  const doc = docs.find(d => d.id === id)
  if (!doc) return [{ at: [], message: 'There is no such page.' }]
  const out = check(doc.fields, value)
  return out.length ? out : checkTogether(id, value as Record<string, unknown>)
}
export const checkPost = (value: unknown): Problem[] => check(post.fields, value)
