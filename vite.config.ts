import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
// Relative imports only below: the `@/` alias doesn't exist while the config itself is loaded.
import { specialServicesFrom, TIMEZONE, todayIn } from './src/lib/calendar'
import about from './src/content/data/about.json'
import calendar from './src/content/data/calendar.json'
import sisterChurches from './src/content/data/sister-churches.json'
import visit from './src/content/data/visit.json'
import watch from './src/content/data/watch.json'
import { events } from './src/content/events'
import { blogPage } from './src/content/pages/blog'
import { site } from './src/content/site'
import { ui } from './src/content/ui'
import { blogPlugin, readPosts } from './vite/blogPlugin'
import { calendarPlugin } from './vite/calendarPlugin'
import { checkWords } from './vite/checkWords'

checkWords()

/** Build date in the church's timezone (YYYY-MM-DD): SSR month of the Calendar + ICS DTSTAMP. */
const BUILD_DATE = todayIn(TIMEZONE)
/** Production origin (Vercel env wins), used for the URL property in the .ics files. */
const SITE_URL = (process.env.VITE_SITE_URL || site.url || '').replace(/\/+$/, '')

/** Blog posts that are due. BLOG_DIR points a trial build at other posts (tests/fixtures/blog). */
const BLOG_DIR = process.env.BLOG_DIR || 'src/content/blog'
const posts = readPosts(BLOG_DIR, BUILD_DATE)

/** What the menu needs of every page; the rest of its words stay in its own chunk (content/chapters.ts). */
const PAGES = { visit: visit.page, about: about.page, calendar: calendar.page, watch: watch.page, 'sister-churches': sisterChurches.page }

/** Sundays still to come that are called off. "Next service" is on every page and needs only these, not all the events. */
const SUNDAYS_OFF = (events.find(e => e.id === 'sunday-worship')?.exceptions ?? []).filter(d => d >= BUILD_DATE)
/** … and the special services that may come before a Sunday, such as Christmas Eve. */
const SPECIAL_SERVICES = specialServicesFrom(events, BUILD_DATE)

export default defineConfig({
  plugins: [
    // Every component is <script setup>, so Vue's Options API code can be left out (≈ 2 KB gzip).
    vue({ features: { optionsAPI: false } }),
    // /calendar/all.ics + /calendar/<id>.ics from src/content/events.ts (see vite/calendarPlugin.ts)
    calendarPlugin({
      events,
      feedName: site.name,
      dtstamp: BUILD_DATE,
      refresh: 'PT12H',
      cancelledLabel: ui.cancelled,
      url: SITE_URL ? `${SITE_URL}/calendar` : undefined,
    }),
    blogPlugin({ posts, dir: BLOG_DIR, title: `${site.name}: ${blogPage.title}`, origin: SITE_URL }),
  ],
  define: {
    __BUILD_YEAR__: JSON.stringify(new Date().getFullYear()),
    __BUILD_DATE__: JSON.stringify(BUILD_DATE),
    __PAGES__: JSON.stringify(PAGES),
    __BLOG__: JSON.stringify(posts.length > 0),
    __SUNDAYS_OFF__: JSON.stringify(SUNDAYS_OFF),
    __SPECIAL_SERVICES__: JSON.stringify(SPECIAL_SERVICES),
  },
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  build: {
    target: 'es2022',
    cssCodeSplit: true,
    assetsInlineLimit: 2048,
    reportCompressedSize: true,
  },
  ssgOptions: {
    script: 'async',
    formatting: 'minify',
    // about.html, sister-churches.html, 404.html (Vercel cleanUrls serves them at /about etc.)
    dirStyle: 'flat',
    includedRoutes: paths => [...paths.filter(p => !p.includes(':')), ...posts.map(p => `/blog/${p.slug}`), '/404'],
    // Inline critical CSS; don't preload every font face (font-display: swap handles it).
    // `preload` is left unset on purpose: beasties' default puts a <link rel=preload as=style>
    // in <head> and the real stylesheet <link> at the end of <body> — no inline JS and no
    // onload= handlers, so it works under our Content-Security-Policy (see vercel.json).
    // 'swap'/'media'/'js'/'js-lazy' all inject inline handlers or scripts that CSP blocks.
    beastiesOptions: { reduceInlineStyles: false, preloadFonts: false, inlineFonts: false },
  },
  test: {
    environment: 'happy-dom',
    include: ['tests/**/*.test.ts'],
  },
})
