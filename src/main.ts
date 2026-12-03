import { ViteSSG } from 'vite-ssg'
import App from './App.vue'
import { routes } from './router/routes'
import { installPageTurn } from './composables/usePageTurn'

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
    if (isClient) installPageTurn(router)
  },
)
