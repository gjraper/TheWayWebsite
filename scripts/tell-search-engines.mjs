// Tells Bing and the other search engines that take part in IndexNow (https://www.indexnow.org) which pages the
// public website has: npm run tell-search, after publishing. No account is needed. The engines only want to see that
// whoever asks owns the site: that is what the text file in public/ with 32 letters and digits for a name is for. It is no secret.
// Google does not take part; it reads sitemap.xml by itself, sooner once the site is in Google Search Console.
import { readdirSync } from 'node:fs'
import { sitemapAddresses } from './lib/dist-html.mjs'

const origin = (process.argv[2] ?? 'https://thewaypraise.vercel.app').replace(/\/+$/, '')
const key = readdirSync('public').map(f => /^([0-9a-f]{32})\.txt$/.exec(f)?.[1]).find(Boolean)
const get = async path => { const r = await fetch(origin + path); if (!r.ok) throw new Error(`${origin}${path} answers ${r.status}`); return r.text() }

if ((await get(`/${key}.txt`)).trim() !== key) throw new Error(`${origin}/${key}.txt does not hold its own name: publish first`)
const urlList = sitemapAddresses(await get('/sitemap.xml'))
if (!urlList.length || !urlList.every(u => u.startsWith(`${origin}/`))) throw new Error(`${origin}/sitemap.xml names no pages, or those of another address: publish first`)
const answer = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify({ host: new URL(origin).host, key, keyLocation: `${origin}/${key}.txt`, urlList }),
})
// 200: taken. 202: taken, the key is still being looked at. Anything else says what is wrong.
console.log(`${answer.status} ${answer.statusText}: ${urlList.length} pages of ${origin}${answer.ok ? '' : `\n${await answer.text()}`}`)
if (!answer.ok) process.exitCode = 1
