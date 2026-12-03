import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
// Relative imports only below: the `@/` alias doesn't exist while the config itself is loaded.
import { TIMEZONE, todayIn } from './src/lib/calendar'
import { chapters } from './src/content/chapters'
import { events } from './src/content/events'
import { site } from './src/content/site'
import { calendarPlugin } from './vite/calendarPlugin'

/** Build date in the church's timezone (YYYY-MM-DD): SSR month of the Calendar + ICS DTSTAMP. */
const BUILD_DATE = todayIn(TIMEZONE)
/** Production origin (Vercel env wins), used for the URL property in the .ics files. */
const SITE_URL = (process.env.VITE_SITE_URL || site.url || '').replace(/\/+$/, '')
const CALENDAR_PATH = chapters.find(c => c.id === 'calendar')?.path

export default defineConfig({
  plugins: [
    vue(),
    // /calendar/all.ics + /calendar/<id>.ics from src/content/events.ts (see vite/calendarPlugin.ts)
    calendarPlugin({
      events,
      feedName: site.name,
      dtstamp: BUILD_DATE,
      refresh: 'PT12H',
      url: SITE_URL && CALENDAR_PATH ? `${SITE_URL}${CALENDAR_PATH}` : undefined,
    }),
  ],
  define: {
    __BUILD_YEAR__: JSON.stringify(new Date().getFullYear()),
    __BUILD_DATE__: JSON.stringify(BUILD_DATE),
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
    includedRoutes: paths => [...paths.filter(p => !p.includes(':')), '/404'],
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
