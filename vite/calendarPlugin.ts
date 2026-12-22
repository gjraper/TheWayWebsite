/**
 * Vite plugin: generates the church calendar files from `src/content/events.ts`.
 *
 *   /calendar/all.ics   — the whole calendar (subscribable feed)
 *   /calendar/<id>.ics  — one file per confirmed event ("Add to calendar"); draft events get none
 *
 * Dev: served by a middleware (`text/calendar`). vite.config.ts imports events.ts statically, so
 * it is a config dependency — editing events.ts makes Vite restart the dev server and the
 * middleware picks up the new events automatically.
 *
 * Build: emitted as assets in the CLIENT build only (vite-ssg also runs an SSR build; we skip it
 * so the files appear exactly once, in dist/calendar/).
 *
 * Relative imports only (no `@/` alias in the Vite config).
 */
import type { Plugin } from 'vite'
import { calendarFiles, type ChurchEvent, type ICSOptions } from '../src/lib/calendar'

export interface CalendarPluginOptions extends Pick<ICSOptions, 'url' | 'dtstamp' | 'refresh' | 'cancelledLabel'> {
  events: readonly ChurchEvent[]
  /** Name of the subscribable feed (`X-WR-CALNAME` in all.ics). */
  feedName: string
}

const ROUTE = /^\/calendar\/([a-z0-9-]+\.ics)$/

export function calendarPlugin(options: CalendarPluginOptions): Plugin {
  const { events, ...icsOptions } = options
  const build = () => calendarFiles(events, icsOptions)
  let isSSR = false

  return {
    name: 'the-way:calendar',

    configResolved(config) {
      isSSR = !!config.build.ssr
    },

    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const match = ROUTE.exec((req.url ?? '').split('?')[0]!)
        if (!match) return next()
        const body = build()[match[1]!]
        if (body === undefined) {
          res.statusCode = 404
          return res.end('Not found')
        }
        res.setHeader('Content-Type', 'text/calendar; charset=utf-8')
        res.setHeader('Cache-Control', 'no-cache')
        res.end(body)
      })
    },

    generateBundle() {
      if (isSSR) return
      for (const [name, source] of Object.entries(build())) {
        this.emitFile({ type: 'asset', fileName: `calendar/${name}`, source })
      }
    },
  }
}
