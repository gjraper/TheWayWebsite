import { ViteSSG } from 'vite-ssg'
import App from './App.vue'
import { prefetchLazyPages, routes } from './router/routes'
import { installPageTurn, placePage } from './composables/usePageTurn'

import './assets/styles/fonts.css' // self-hosted variable fonts, latin subset only
import './assets/styles/tokens.css'
import './assets/styles/base.css'
import './assets/styles/typography.css'

export const createApp = ViteSSG(
  App,
  {
    routes,
    scrollBehavior: placePage,
  },
  ({ router, isClient }) => {
    if (!isClient) return
    installPageTurn(router)
    // Warm up lazy-loaded pages once the first page is ready and the browser is
    // idle, so turning to them is as instant as to any other page. See router/routes.ts.
    router.isReady().then(() => {
      const idle = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 1500))
      idle(() => { void prefetchLazyPages() }, { timeout: 4000 })
      // Everything that moves (src/light) is loaded afterwards. If it never arrives, the page is
      // simply the page: nothing waits for it and nothing is hidden for it.
      import('./light').then(m => m.start(), () => {})
      // On a phone the line waits for this one: asked for only by the light, it would come a round trip later.
      if (!matchMedia('(min-width: 48rem)').matches) import('./light/room').catch(() => {})
    }, () => {})
  },
  // Take over the pre-rendered page as it stands (the logo may already be written, a question
  // open). The dev server has no pre-rendered page to take over.
  { hydration: import.meta.env.PROD },
)
