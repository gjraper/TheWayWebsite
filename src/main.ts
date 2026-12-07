import { ViteSSG } from 'vite-ssg'
import App from './App.vue'
import { prefetchLazyPages, routes } from './router/routes'
import { installPageTurn } from './composables/usePageTurn'
import { installMotion } from './motion/install'

import './assets/styles/fonts.css' // self-hosted variable fonts, latin subset only
import './assets/styles/tokens.css'
import './assets/styles/base.css'
import './assets/styles/typography.css'
import './assets/styles/page-turn.css'

export const createApp = ViteSSG(
  App,
  {
    routes,
    // Scrolling on page changes is owned by usePageTurn (it lines the new page
    // up with the page being turned). The router only handles #anchor links.
    scrollBehavior(to) {
      if (to.hash) return { el: to.hash, top: 24 }
      return false
    },
  },
  ({ router, isClient }) => {
    if (!isClient) return
    installPageTurn(router)
    // Warm up lazy-loaded pages (the Calendar) once the first page is ready and the browser is
    // idle, so turning to them is as instant as to any other page. See router/routes.ts.
    router.isReady().then(() => {
      const idle = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 1500))
      idle(() => { void prefetchLazyPages() }, { timeout: 4000 })
      // The motion layer (anime.js scroll effects) is a lazy chunk too; never fetched for
      // readers who prefer reduced motion. See src/motion/install.ts.
      installMotion(cb => idle(cb, { timeout: 4000 }))
    }, () => {})
  },
)
