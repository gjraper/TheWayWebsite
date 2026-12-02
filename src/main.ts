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
    // A book opens every page at the top (the page-turn also resets scroll).
    scrollBehavior(to, from) {
      if (to.hash) return { el: to.hash, top: 24 }
      if (to.path !== from.path) return { top: 0 }
      return undefined
    },
  },
  ({ router, isClient }) => {
    if (isClient) installPageTurn(router)
  },
)
