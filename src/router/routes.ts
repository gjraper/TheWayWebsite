import type { RouteRecordRaw } from 'vue-router'
import { chapters, type Chapter } from '@/content/chapters'
import HomePage from '@/pages/HomePage.vue'
import AboutPage from '@/pages/AboutPage.vue'
import SisterChurchesPage from '@/pages/SisterChurchesPage.vue'
import NotFoundPage from '@/pages/NotFoundPage.vue'

/**
 * Pages are statically imported: the whole book is small (a few KB per page),
 * so every page turn is instant with no extra network request.
 * To add a page: add a chapter in content/chapters.ts, a component in pages/,
 * and map it here.
 */
const components: Record<Chapter['id'], RouteRecordRaw['component']> = {
  home: HomePage,
  about: AboutPage,
  'sister-churches': SisterChurchesPage,
}

export const routes: RouteRecordRaw[] = [
  ...chapters.map(c => ({ path: c.path, name: c.id, component: components[c.id]! })),
  { path: '/:pathMatch(.*)*', name: 'not-found', component: NotFoundPage },
]
